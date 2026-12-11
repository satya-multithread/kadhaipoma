/**
 * Horoscope gateway (Supabase Edge Function). Replaces the Expo dev-server gateway (app/api/horoscope) once the app
 * runs on Supabase, so it works on any network with no Mac.
 *
 * The app sends profile ids, never birth details of another family. This function:
 *  - checks who is calling (their Supabase sign-in) and what they may see, using their own RPCs under RLS;
 *  - reads birth details and porutham keys on the server (service role) only after those checks;
 *  - adds the engine's secret key (HOROSCOPE_ENGINE_KEY, a Supabase secret) and calls the engine on Cloud Run;
 *  - copies each PDF into the private `reports` bucket ({profile_id}/{file}.pdf) and returns `reports/<path>`,
 *    which the app opens through a short-lived signed link.
 * Astrology is optional per profile (`uses_astrology`): when it's off on either side nothing is calculated.
 * The engine never labels a match good or bad; only scores and reports are returned.
 *
 *   birth-chart     { profileId, language, person }            free, own profile (at sign-up)
 *   birth-chart-pdf { profileId, language }                    free, own profile: the PDF in that language
 *   chart           { profileId }                               free, another profile's positions; nothing kept
 *   score           { viewerId, candidateIds }                  free, x/10 for profiles the viewer may see
 *   porutham-report { viewerId, matchId, language, receipt }    paid
 *   full-report     { profileId, language, receipt }            paid
 */
import { createClient, type SupabaseClient } from 'npm:@supabase/supabase-js@2';

type Json = Record<string, unknown>;

const ENGINE_URL = (Deno.env.get('HOROSCOPE_ENGINE_URL') ?? '').replace(/\/$/, '');
const ENGINE_KEY = Deno.env.get('HOROSCOPE_ENGINE_KEY') ?? '';
const ALLOW_TEST_PAYMENTS = Deno.env.get('ALLOW_TEST_PAYMENTS') === '1';
const SUPABASE_URL = Deno.env.get('SUPABASE_URL') ?? '';
const ANON_KEY = Deno.env.get('SUPABASE_ANON_KEY') ?? '';
const SERVICE_KEY = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '';
const BUCKET = 'reports';
const PDF_HELP = 'The horoscope engine couldn’t make the PDF. Please try again in a minute.';

class HttpError extends Error {
  constructor(public status: number, message: string) {
    super(message);
  }
}

const cors = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

const reply = (body: Json, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...cors, 'Content-Type': 'application/json' } });

/** Every engine call carries the family's language (the app always sends it; Tamil only if it's missing). */
const lang = (x: unknown) => (x === 'en' ? 'en' : 'ta');
const uuid = (x: unknown): string => {
  const s = String(x ?? '');
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(s)) throw new HttpError(400, 'Bad profile id');
  return s.toLowerCase();
};

// ───────────── Engine ─────────────

async function engine(path: string, body: Json): Promise<Json> {
  if (!ENGINE_URL || !ENGINE_KEY) throw new HttpError(500, 'The horoscope engine isn’t set up yet.');
  let res: Response | null = null;
  // Two tries: Cloud Run may be waking up (it sleeps when nobody uses it).
  for (let attempt = 0; attempt < 2 && !res; attempt++) {
    try {
      res = await fetch(`${ENGINE_URL}${path}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'X-API-Key': ENGINE_KEY },
        body: JSON.stringify(body),
      });
    } catch (e) {
      console.warn(`[horoscope] ${path}:`, e instanceof Error ? e.message : e);
      res = null;
    }
  }
  if (!res) throw new HttpError(502, 'Couldn’t reach the horoscope engine. Please try again.');
  const text = await res.text();
  let data: Json = {};
  try {
    data = JSON.parse(text) as Json;
  } catch {
    // plain-text error from the engine
  }
  if (!res.ok) {
    const detail = typeof data.detail === 'string' ? data.detail : '';
    console.warn(`[horoscope] ${path} -> ${res.status} ${detail || text.slice(0, 200)}`);
    throw new HttpError(res.status, detail || (res.status >= 500 ? PDF_HELP : `Engine error ${res.status}`));
  }
  return data;
}

/** Copies a PDF the engine made into the private bucket. Returns `reports/<path>` for the app. */
async function keepPdf(admin: SupabaseClient, engineUrl: unknown, dest: string): Promise<string> {
  if (typeof engineUrl !== 'string') throw new HttpError(502, PDF_HELP);
  const m = engineUrl.match(/\/(profiles|matches)\/([A-Za-z0-9_-]+)\/files\/([A-Za-z0-9_.-]+\.pdf)/);
  if (!m) throw new HttpError(502, PDF_HELP);
  const res = await fetch(`${ENGINE_URL}/${m[1]}/${m[2]}/files/${m[3]}`, { headers: { 'X-API-Key': ENGINE_KEY } });
  if (!res.ok) throw new HttpError(502, PDF_HELP);
  const bytes = new Uint8Array(await res.arrayBuffer());
  const { error } = await admin.storage.from(BUCKET).upload(dest, bytes, { contentType: 'application/pdf', upsert: true });
  if (error) throw new HttpError(500, `Couldn’t save the PDF: ${error.message}`);
  return `${BUCKET}/${dest}`;
}

// ───────────── Who may see what (the caller's own RPCs, under RLS) ─────────────

async function isMember(user: SupabaseClient, profileId: string): Promise<boolean> {
  const { data, error } = await user.rpc('is_member_of', { p: profileId });
  if (error) throw new HttpError(500, error.message);
  return data === true;
}

async function requireMember(user: SupabaseClient, profileId: string) {
  if (!(await isMember(user, profileId))) throw new HttpError(403, 'You aren’t linked to this profile.');
}

async function myProfileIds(user: SupabaseClient): Promise<string[]> {
  const { data, error } = await user.rpc('my_profiles');
  if (error) throw new HttpError(500, error.message);
  return ((data ?? []) as { id: string }[]).map((p) => p.id);
}

/** Whether `viewerId` (a profile the caller runs) may open `matchId`'s profile. */
async function canSee(user: SupabaseClient, viewerId: string, matchId: string): Promise<boolean> {
  const { data, error } = await user.rpc('get_match', { for_profile: viewerId, match_id: matchId });
  if (error) return false;
  return data != null;
}

// ───────────── Server-side reads (service role, after the checks above) ─────────────

interface ProfileRow {
  id: string;
  full_name: string;
  gender: 'female' | 'male';
  uses_astrology: boolean;
}

interface BirthRow {
  birth_date: string;
  birth_time: string;
  birth_place: string;
  birth_latitude: number;
  birth_longitude: number;
  birth_timezone: string;
}

async function profileOf(admin: SupabaseClient, id: string): Promise<ProfileRow> {
  const { data, error } = await admin.from('profiles').select('id, full_name, gender, uses_astrology').eq('id', id).maybeSingle();
  if (error) throw new HttpError(500, error.message);
  if (!data) throw new HttpError(404, 'Profile not found');
  return data as ProfileRow;
}

async function personOf(admin: SupabaseClient, p: ProfileRow): Promise<Json> {
  if (!p.uses_astrology) throw new HttpError(409, 'This family doesn’t use horoscope matching.');
  const { data, error } = await admin.from('birth_details').select('*').eq('profile_id', p.id).maybeSingle();
  if (error) throw new HttpError(500, error.message);
  if (!data) throw new HttpError(409, 'This profile has no birth details yet.');
  const b = data as BirthRow;
  return {
    name: p.full_name,
    gender: p.gender,
    dob: b.birth_date,
    tob: b.birth_time,
    place: b.birth_place,
    lat: b.birth_latitude,
    lon: b.birth_longitude,
    timezone: b.birth_timezone,
  };
}

/** Payments are a test stub for pre-alpha (services/payments.ts): only test receipts, and only while allowed. */
function checkReceipt(r: unknown) {
  const receipt = (r ?? {}) as { ref?: string; mode?: string };
  if (!ALLOW_TEST_PAYMENTS) throw new HttpError(402, 'Payments are not connected yet.');
  if (!receipt.ref || receipt.mode !== 'test' || !receipt.ref.startsWith('test_')) throw new HttpError(402, 'Payment needed.');
}

// ───────────── Actions ─────────────

async function handle(action: string, body: Json, user: SupabaseClient, admin: SupabaseClient): Promise<Json> {
  switch (action) {
    case 'birth-chart': {
      // Sign-up: the family has just typed the birth details; they aren't saved yet, so they come in the body.
      const profileId = uuid(body.profileId);
      await requireMember(user, profileId);
      const person = (body.person ?? {}) as Json;
      const language = lang(body.language);
      try {
        const r = await engine(`/profiles/${profileId}/birth-chart`, { ...person, plan: 'free', language, force: true });
        let pdfPath: string | null = null;
        try {
          pdfPath = await keepPdf(admin, r.pdf_url, `${profileId}/birth_chart_${language}.pdf`);
          // New birth details: the other language's PDF is out of date; it's made again when someone asks.
          await admin.storage.from(BUCKET).remove([`${profileId}/birth_chart_${language === 'ta' ? 'en' : 'ta'}.pdf`]);
        } catch (e) {
          console.warn('[horoscope] birth chart PDF not kept:', e instanceof Error ? e.message : e);
        }
        return { poruthamKey: r.porutham_key, pdfPath, chart: r.chart ?? null };
      } catch (e) {
        // The key and chart need no PDF, so sign-up still works if the PDF maker fails.
        if (!(e instanceof HttpError) || e.status < 500) throw e;
        const k = await engine('/profiles/key', { ...person, plan: 'free', language });
        const c = await engine('/profiles/chart', { ...person, plan: 'free', language });
        return { poruthamKey: k.porutham_key, pdfPath: null, pdfNote: PDF_HELP, chart: c.chart ?? null };
      }
    }

    case 'birth-chart-pdf': {
      // The free jathagam PDF in Tamil or English, whichever the family's switch shows (founder, 2026-12-11).
      // Made once per language from the saved birth details, then kept.
      const profileId = uuid(body.profileId);
      await requireMember(user, profileId);
      const language = lang(body.language);
      const file = `birth_chart_${language}.pdf`;
      const { data: found } = await admin.storage.from(BUCKET).list(profileId, { search: file });
      if ((found ?? []).some((f) => f.name === file)) return { pdfPath: `${BUCKET}/${profileId}/${file}` };
      const person = await personOf(admin, await profileOf(admin, profileId));
      const r = await engine(`/profiles/${profileId}/birth-chart`, { ...person, plan: 'free', language, force: true });
      return { pdfPath: await keepPdf(admin, r.pdf_url, `${profileId}/${file}`) };
    }

    case 'chart': {
      // Another family's chart, when someone taps "View chart". Positions only; nothing is stored.
      const target = uuid(body.profileId);
      const mine = await myProfileIds(user);
      let allowed = mine.includes(target);
      for (const v of mine) {
        if (allowed) break;
        allowed = await canSee(user, v, target);
      }
      if (!allowed) throw new HttpError(404, 'Profile not found');
      const person = await personOf(admin, await profileOf(admin, target));
      const r = await engine('/profiles/chart', { ...person, plan: 'free', language: lang(body.language) });
      return { chart: r.chart };
    }

    case 'score': {
      const viewerId = uuid(body.viewerId);
      await requireMember(user, viewerId);
      const viewer = await profileOf(admin, viewerId);
      if (!viewer.uses_astrology) return { results: [] };
      const wanted = [...new Set(((body.candidateIds ?? []) as unknown[]).map(uuid))].slice(0, 500);
      if (wanted.length === 0) return { results: [] };

      // Only profiles the viewer may see: the feed, plus single profiles they can open.
      const { data: feed, error: feedErr } = await user.rpc('discover_profiles', { for_profile: viewerId });
      if (feedErr) throw new HttpError(500, feedErr.message);
      const visible = new Set(((feed ?? []) as { id: string }[]).map((c) => c.id));
      const rest = wanted.filter((id) => !visible.has(id)).slice(0, 20);
      for (const id of rest) if (await canSee(user, viewerId, id)) visible.add(id);
      const ids = wanted.filter((id) => visible.has(id));
      if (ids.length === 0) return { results: [] };

      const { data: vk } = await admin.from('horoscopes').select('porutham_key').eq('profile_id', viewerId).maybeSingle();
      const viewerKey = (vk as { porutham_key: Json | null } | null)?.porutham_key;
      if (!viewerKey) return { results: [] };
      const { data: rows, error } = await admin
        .from('horoscopes')
        .select('profile_id, porutham_key, profiles!inner(uses_astrology)')
        .in('profile_id', ids)
        .eq('profiles.uses_astrology', true)
        .not('porutham_key', 'is', null);
      if (error) throw new HttpError(500, error.message);
      const candidates = ((rows ?? []) as { profile_id: string; porutham_key: Json }[]).map((r) => ({
        id: r.profile_id,
        key: r.porutham_key,
      }));
      if (candidates.length === 0) return { results: [] };
      const r = await engine('/porutham/score', {
        plan: 'free',
        language: lang(body.language),
        viewer_key: viewerKey,
        viewer_role: viewer.gender === 'female' ? 'bride' : 'groom',
        candidates,
      });
      const results = ((r.results ?? []) as { id: string; score?: number }[]).map((x) => ({ id: x.id, score: x.score }));
      return { results };
    }

    case 'porutham-report': {
      checkReceipt(body.receipt);
      const viewerId = uuid(body.viewerId);
      const matchId = uuid(body.matchId);
      await requireMember(user, viewerId);
      if (!(await canSee(user, viewerId, matchId))) throw new HttpError(404, 'Profile not found');
      const me = await personOf(admin, await profileOf(admin, viewerId));
      const them = await personOf(admin, await profileOf(admin, matchId));
      const [bride, groom] = me.gender === 'female' ? [me, them] : [them, me];
      const language = lang(body.language);
      const r = await engine('/porutham/report', { plan: 'porutham', language, bride, groom });
      const pdfPath = await keepPdf(admin, r.pdf_url, `${viewerId}/porutham_${matchId}_${language}.pdf`);
      return { pdfPath };
    }

    case 'full-report': {
      checkReceipt(body.receipt);
      const profileId = uuid(body.profileId);
      await requireMember(user, profileId);
      const person = await personOf(admin, await profileOf(admin, profileId));
      const language = lang(body.language);
      const r = await engine(`/profiles/${profileId}/full-report`, { ...person, plan: 'premium', language });
      const pdfPath = await keepPdf(admin, r.pdf_url, `${profileId}/full_report_${language}.pdf`);
      return { pdfPath };
    }

    default:
      throw new HttpError(404, 'Unknown horoscope action');
  }
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors });
  if (req.method !== 'POST') return reply({ error: 'Not found' }, 404);
  try {
    const auth = req.headers.get('Authorization') ?? '';
    if (!auth.startsWith('Bearer ')) throw new HttpError(401, 'Please sign in.');
    const user = createClient(SUPABASE_URL, ANON_KEY, {
      global: { headers: { Authorization: auth } },
      auth: { persistSession: false },
    });
    const { data: who, error: whoErr } = await user.auth.getUser(auth.slice(7));
    if (whoErr || !who.user) throw new HttpError(401, 'Please sign in.');
    const admin = createClient(SUPABASE_URL, SERVICE_KEY, { auth: { persistSession: false } });
    const body = (await req.json()) as Json;
    return reply(await handle(String(body.action ?? ''), body, user, admin));
  } catch (e) {
    if (e instanceof HttpError) return reply({ error: e.message }, e.status);
    console.error('[horoscope]', e);
    return reply({ error: e instanceof Error ? e.message : 'Horoscope gateway failed' }, 500);
  }
});
