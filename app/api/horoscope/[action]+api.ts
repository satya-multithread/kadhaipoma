/**
 * Horoscope gateway (server-side, runs in the Expo dev server; never bundled into the app).
 *
 * The app calls these routes; this file adds the engine's secret API key and forwards to the South Indian
 * horoscope engine. The key stays in HOROSCOPE_ENGINE_KEY (.env.local, gitignored), never in EXPO_PUBLIC_*.
 * Phase 5: move this logic to a Supabase Edge Function that also reads birth details from the database, so
 * the app sends only profile ids.
 *
 *   POST /api/horoscope/birth-chart      free: porutham key + 1-page birth chart PDF
 *   POST /api/horoscope/score            free: x/10 porutham for many profiles at once
 *   POST /api/horoscope/chart            free: rasi/navamsa positions to draw another profile's chart; nothing kept
 *   POST /api/horoscope/porutham-report  paid: detailed porutham PDF
 *   POST /api/horoscope/full-report      paid: detailed horoscope PDF
 *   GET  /api/horoscope/file?kind=&id=&name=   streams a PDF the engine made
 */

const ENGINE_URL = (process.env.HOROSCOPE_ENGINE_URL ?? 'http://localhost:8000').replace(/\/$/, '');
const ENGINE_KEY = process.env.HOROSCOPE_ENGINE_KEY ?? '';
const PDF_HELP =
  'The engine couldn’t make the PDF. On this Mac it needs the pango library: see docs/HOROSCOPE_ENGINE.md.';

type Json = Record<string, unknown>;

interface Receipt {
  ref?: string;
  mode?: string;
}

class GatewayError extends Error {
  constructor(
    public status: number,
    message: string,
  ) {
    super(message);
  }
}

function json(body: Json, status = 200): Response {
  return Response.json(body, { status });
}

function actionOf(request: Request): string {
  return new URL(request.url).pathname.split('/').filter(Boolean).pop() ?? '';
}

async function engine(path: string, body: Json): Promise<Json> {
  if (!ENGINE_KEY) throw new GatewayError(500, 'HOROSCOPE_ENGINE_KEY is not set in .env.local.');
  let res: Response | null = null;
  // Two tries: after an engine error the kept-alive connection can be closed under us.
  for (let attempt = 0; attempt < 2 && !res; attempt++) {
    try {
      res = await fetch(`${ENGINE_URL}${path}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'X-API-Key': ENGINE_KEY },
        body: JSON.stringify(body),
      });
    } catch (e) {
      console.warn(`[horoscope gateway] ${path}:`, e instanceof Error ? (e.cause ?? e.message) : e);
      res = null;
    }
  }
  if (!res) {
    throw new GatewayError(502, 'The horoscope engine isn’t running. Start it with ~/kadhaipoma-engine/start.sh.');
  }
  const text = await res.text();
  let data: Json = {};
  try {
    data = JSON.parse(text) as Json;
  } catch {
    // the engine answers plain text on a crash
  }
  if (!res.ok) {
    const detail = typeof data.detail === 'string' ? data.detail : '';
    throw new GatewayError(res.status, detail || (res.status >= 500 ? PDF_HELP : `Engine error ${res.status}`));
  }
  return data;
}

/** The engine's file link → this gateway's file route (app-relative, so it works over LAN and tunnel). */
function filePath(engineUrl: unknown): string | null {
  if (typeof engineUrl !== 'string') return null;
  const m = engineUrl.match(/\/(profiles|matches)\/([A-Za-z0-9_-]+)\/files\/([A-Za-z0-9_.-]+\.pdf)/);
  if (!m) return null;
  const q = new URLSearchParams({ kind: m[1], id: m[2], name: m[3] });
  return `/api/horoscope/file?${q.toString()}`;
}

/** Payments are stubbed (services/payments.ts): accept test receipts only, and never in production. */
function checkReceipt(r: Receipt | undefined): void {
  if (process.env.NODE_ENV === 'production') throw new GatewayError(402, 'Payments are not connected yet.');
  if (!r?.ref || r.mode !== 'test' || !r.ref.startsWith('test_')) throw new GatewayError(402, 'Payment needed.');
}

/** Every engine call carries the family's language (the app always sends it; Tamil only if it's missing). */
const lang = (x: unknown) => (x === 'en' ? 'en' : 'ta');
const safeId = (x: unknown) => String(x ?? '').replace(/[^A-Za-z0-9_-]/g, '_').slice(0, 64) || 'profile';

async function handle(action: string, body: Json): Promise<Json> {
  switch (action) {
    case 'birth-chart': {
      const person = body.person as Json;
      const id = safeId(body.profileId);
      try {
        const r = await engine(`/profiles/${id}/birth-chart`, { ...person, plan: 'free', language: lang(body.language), force: true });
        return { poruthamKey: r.porutham_key, pdfPath: filePath(r.pdf_url), chart: r.chart ?? null };
      } catch (e) {
        // The key needs no PDF, so onboarding still works while the PDF maker is missing.
        if (!(e instanceof GatewayError) || e.status < 500) throw e;
        const r = await engine('/profiles/key', { ...person, plan: 'free', language: lang(body.language) });
        const c = await engine('/profiles/chart', { ...person, plan: 'free', language: lang(body.language) });
        return { poruthamKey: r.porutham_key, pdfPath: null, pdfNote: PDF_HELP, chart: c.chart ?? null };
      }
    }
    case 'chart': {
      // Another family's chart, worked out when they tap "View chart". The engine stores nothing and the answer
      // has no birth date, time or place (engine v4.1+).
      const r = await engine('/profiles/chart', { ...(body.person as Json), plan: 'free', language: lang(body.language) });
      return { chart: r.chart };
    }
    case 'score': {
      const r = await engine('/porutham/score', {
        plan: 'free',
        language: lang(body.language),
        viewer_key: body.viewerKey,
        viewer_role: body.viewerRole,
        candidates: body.candidates,
      });
      return { results: r.results };
    }
    case 'porutham-report': {
      checkReceipt(body.receipt as Receipt);
      const r = await engine('/porutham/report', {
        plan: 'porutham',
        language: lang(body.language),
        bride: body.bride,
        groom: body.groom,
      });
      const pdfPath = filePath(r.pdf_url);
      if (!pdfPath) throw new GatewayError(502, PDF_HELP);
      return { pdfPath };
    }
    case 'full-report': {
      checkReceipt(body.receipt as Receipt);
      const r = await engine(`/profiles/${safeId(body.profileId)}/full-report`, {
        ...(body.person as Json),
        plan: 'premium',
        language: lang(body.language),
      });
      const pdfPath = filePath(r.pdf_url);
      if (!pdfPath) throw new GatewayError(502, PDF_HELP);
      return { pdfPath };
    }
    default:
      throw new GatewayError(404, 'Unknown horoscope action');
  }
}

export async function POST(request: Request): Promise<Response> {
  try {
    const body = (await request.json()) as Json;
    return json(await handle(actionOf(request), body));
  } catch (e) {
    if (e instanceof GatewayError) return json({ error: e.message }, e.status);
    return json({ error: e instanceof Error ? e.message : 'Horoscope gateway failed' }, 500);
  }
}

export async function GET(request: Request): Promise<Response> {
  if (actionOf(request) !== 'file') return json({ error: 'Not found' }, 404);
  const q = new URL(request.url).searchParams;
  const kind = q.get('kind');
  const id = q.get('id') ?? '';
  const name = q.get('name') ?? '';
  if ((kind !== 'profiles' && kind !== 'matches') || !/^[A-Za-z0-9_-]{1,64}$/.test(id) || !/^[a-z_]+\.pdf$/.test(name)) {
    return json({ error: 'Bad file' }, 400);
  }
  try {
    const res = await fetch(`${ENGINE_URL}/${kind}/${id}/files/${name}`, { headers: { 'X-API-Key': ENGINE_KEY } });
    if (!res.ok) return json({ error: 'Report not found' }, res.status);
    return new Response(await res.arrayBuffer(), {
      headers: { 'Content-Type': 'application/pdf', 'Content-Disposition': `inline; filename="${name}"` },
    });
  } catch {
    return json({ error: 'The horoscope engine isn’t running.' }, 502);
  }
}
