import Constants from 'expo-constants';
import { Linking, Platform } from 'react-native';
import { NAKSHATRA_SIGNS, RASI_SIGNS } from '@/constants/astro';
import type { BirthDetails, ChartPlacement, Gender, Horoscope, PaidReport, PoruthamKey, ReportLanguage } from '@/types/domain';
import { USE_MOCKS, delay } from './config';
import { supabase } from './supabase';
import type { PaymentReceipt } from './payments';

/**
 * Horoscope, porutham and the PDF reports, from the South Indian horoscope engine.
 *
 * The engine runs as its own service and needs a secret API key, so the app never calls it directly. It calls
 * a gateway that holds the key server-side and adds it:
 *  - Supabase mode: the `horoscope` Edge Function (supabase/functions/horoscope), which calls the engine on Cloud
 *    Run and reads other families' birth details itself, so the app sends only profile ids. PDFs are kept in the
 *    private `reports` bucket and opened with short-lived signed links (`openReport`).
 *  - Demo mode: `app/api/horoscope/[action]+api.ts` inside the Expo dev server, with the engine on the Mac.
 *
 * Switch it on with EXPO_PUBLIC_USE_HOROSCOPE_ENGINE=1 in .env.local (see docs/HOROSCOPE_ENGINE.md). Off, the
 * app uses deterministic demo values, as before.
 *
 * The engine never labels a match good or bad: it gives a score out of 10 and each porutham's strength only.
 * The app keeps it that way.
 */
export const ENGINE_ON = process.env.EXPO_PUBLIC_USE_HOROSCOPE_ENGINE === '1';

/**
 * The app's language, sent with every engine call (engine v5.1.1: `language: "ta" | "en"`), so nothing relies on the
 * engine's default. `LanguageProvider` keeps it in step with the language the family chose.
 */
let engineLanguage: ReportLanguage = 'en';
export function setEngineLanguage(lang: ReportLanguage): void {
  engineLanguage = lang;
}


// ───────────── Talking to the gateway ─────────────

/** Where the gateway is: the dev server the app was loaded from (LAN address or tunnel). */
export function gatewayOrigin(): string {
  const override = process.env.EXPO_PUBLIC_HOROSCOPE_GATEWAY_URL;
  if (override) return override.replace(/\/$/, '');
  if (Platform.OS === 'web') return '';
  const host = Constants.expoConfig?.hostUri;
  if (!host) throw new Error('Can’t find the dev server address for the horoscope engine.');
  // LAN (192.168.x.x:8081) and localhost are plain http; Expo's tunnel (*.on.expo.app, *.exp.direct) is https.
  const local = /^(localhost|(\d{1,3}\.){3}\d{1,3})(:\d+)?$/.test(host);
  return `${local ? 'http' : 'https'}://${host}`;
}

/** Full address of a PDF the gateway serves (paths come back app-relative). */
export function reportUrl(path: string): string {
  return `${gatewayOrigin()}${path}`;
}

interface GatewayError {
  error?: string;
}

async function callGateway<T>(action: string, payload: object): Promise<T> {
  // A report's own language (chosen at payment) wins; every other call goes in the app's language.
  const body = { language: engineLanguage, ...payload };
  if (!USE_MOCKS) return callFunction<T>(action, body);
  let res: Response;
  try {
    res = await fetch(`${gatewayOrigin()}/api/horoscope/${action}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    });
  } catch {
    throw new Error('Couldn’t reach the horoscope engine. Is it running on the Mac?');
  }
  const data = (await res.json().catch(() => ({}))) as T & GatewayError;
  if (!res.ok) throw new Error(data.error ?? `Horoscope engine failed (${res.status})`);
  return data;
}

/** Supabase mode: the `horoscope` Edge Function, signed in as the current user. */
async function callFunction<T>(action: string, body: object): Promise<T> {
  const { data, error } = await supabase().functions.invoke<T & GatewayError>('horoscope', { body: { action, ...body } });
  if (error) {
    const context = (error as { context?: Response }).context;
    const detail = context ? ((await context.json().catch(() => ({}))) as GatewayError).error : undefined;
    throw new Error(detail ?? 'Couldn’t reach the horoscope engine. Please try again.');
  }
  if (!data) throw new Error('The horoscope engine sent nothing back. Please try again.');
  if (data.error) throw new Error(data.error);
  return data;
}

const REPORT_BUCKET = 'reports/';
const REPORT_LINK_SECONDS = 10 * 60;

/** Opens a PDF report: a short-lived signed link for kept reports (Supabase), the dev gateway in demo mode. */
export async function openReport(path: string): Promise<void> {
  if (Platform.OS === 'web' && typeof window !== 'undefined') {
    // Open the new tab during the tap (phone browsers block tabs opened later), then point it at the signed link.
    // The app stays as it was in its own tab.
    const tab = window.open('', '_blank');
    try {
      const url = await reportLink(path);
      if (tab) tab.location.href = url;
      else window.location.assign(url);
    } catch (e) {
      tab?.close();
      throw e;
    }
    return;
  }
  await Linking.openURL(await reportLink(path));
}

/**
 * Opens the free jathagam PDF in the language the horoscope switch shows (Tamil unless they picked English).
 * The server makes it once per language from the saved birth details. Demo mode has one PDF only.
 */
export async function openBirthChartPdf(profileId: string, language: ReportLanguage, knownPath?: string): Promise<void> {
  const pathFor = async (): Promise<string> => {
    if (knownPath && (USE_MOCKS || knownPath.endsWith(`_${language}.pdf`))) return knownPath;
    if (USE_MOCKS) throw new Error('The birth chart PDF isn’t ready yet.');
    const r = await callGateway<{ pdfPath: string }>('birth-chart-pdf', { profileId, language });
    return r.pdfPath;
  };
  if (Platform.OS === 'web' && typeof window !== 'undefined') {
    // As openReport: the tab opens during the tap, then goes to the PDF once it's ready.
    const tab = window.open('', '_blank');
    try {
      const url = await reportLink(await pathFor());
      if (tab) tab.location.href = url;
      else window.location.assign(url);
    } catch (e) {
      tab?.close();
      throw e;
    }
    return;
  }
  await Linking.openURL(await reportLink(await pathFor()));
}

/** A link to open a PDF report with. Kept reports (`reports/…`) get a signed link that expires in 10 minutes. */
export async function reportLink(path: string): Promise<string> {
  if (!path.startsWith(REPORT_BUCKET)) return reportUrl(path);
  const { data, error } = await supabase()
    .storage.from('reports')
    .createSignedUrl(path.slice(REPORT_BUCKET.length), REPORT_LINK_SECONDS);
  if (error || !data) throw new Error('Couldn’t open the report. Please try again.');
  return data.signedUrl;
}

/** Birth details in the engine's shape. */
function toPerson(birth: BirthDetails, name?: string) {
  return {
    name,
    dob: birth.birthDate,
    tob: birth.birthTime,
    place: birth.birthPlace,
    lat: birth.birthLatitude,
    lon: birth.birthLongitude,
    timezone: birth.birthTimezone,
  };
}

// ───────────── Horoscope at the birth-details step ─────────────

interface BirthChartResponse {
  poruthamKey: PoruthamKey;
  /** App-relative path of the free birth chart PDF, or null when the engine couldn't make the PDF. */
  pdfPath: string | null;
  pdfNote?: string;
  /** Rasi and navamsa positions for drawing the charts in the app. */
  chart: ChartPlacement[] | null;
}

/**
 * Generates the horoscope from birth details, and with the engine also the porutham key and the free birth
 * chart PDF (in the app's current language).
 */
export async function generateHoroscope(
  birth: BirthDetails,
  opts: { profileId: string; language: ReportLanguage; name: string; gender: Gender },
): Promise<Horoscope> {
  if (ENGINE_ON) {
    const r = await callGateway<BirthChartResponse>('birth-chart', {
      profileId: opts.profileId,
      language: opts.language,
      // The chart always carries the name; father/mother aren't asked at sign-up, so the engine prints "-".
      person: { ...toPerson(birth, opts.name), gender: opts.gender },
    });
    return { ...horoscopeFromKey(r.poruthamKey, r.pdfPath ?? undefined), chart: r.chart ?? undefined };
  }

  await delay(1200);
  const seed = hash(`${birth.birthDate}T${birth.birthTime}@${birth.birthPlace.toLowerCase()}`);
  const nak = seed % 27;
  return {
    rasi: RASI_SIGNS[Math.floor((nak * 12) / 27)].name,
    nakshatra: NAKSHATRA_SIGNS[nak].name,
    pada: (seed % 4) + 1,
    lagna: RASI_SIGNS[(seed >>> 3) % 12].name,
    doshas: [],
    source: 'mock',
  };
}

/** The horoscope summary the app shows, from the engine's porutham key. */
export function horoscopeFromKey(key: PoruthamKey, birthChartPath?: string): Horoscope {
  return {
    rasi: RASI_SIGNS[key.rasi].name,
    nakshatra: NAKSHATRA_SIGNS[key.nak].name,
    pada: key.pada ?? 1,
    lagna: RASI_SIGNS[key.lagna ?? key.rasi].name,
    // Engine v5.0 no longer works out dosham, so none is shown (older saved values are ignored too).
    doshas: [],
    source: 'engine',
    poruthamKey: key,
    birthChartPath,
  };
}

/** A minimal key from the rasi and nakshatra names, for profiles saved before the engine was connected. */
export function keyFromSigns(rasi: string, nakshatra: string): PoruthamKey | null {
  const r = RASI_SIGNS.findIndex((s) => s.name === rasi);
  const n = NAKSHATRA_SIGNS.findIndex((s) => s.name === nakshatra);
  return r < 0 || n < 0 ? null : { nak: n, rasi: r };
}

export function keyOf(h: Horoscope): PoruthamKey | null {
  return h.poruthamKey ?? keyFromSigns(h.rasi, h.nakshatra);
}

// ───────────── Another profile's chart, on tap ─────────────

/**
 * The rasi and navamsa positions for another family's profile, worked out when someone taps "View chart".
 * Nothing is saved (founder, 2026-12-06), and the answer carries no birth date or time.
 */
export async function fetchChartPositions(birth: BirthDetails): Promise<ChartPlacement[]> {
  if (!ENGINE_ON) throw new Error('The chart needs the horoscope engine. See docs/HOROSCOPE_ENGINE.md.');
  const r = await callGateway<{ chart: ChartPlacement[] }>('chart', { person: toPerson(birth) });
  return r.chart;
}

/** Supabase mode: another profile's chart, worked out on the server from its id (birth details never reach the app). */
export async function fetchChartById(profileId: string): Promise<ChartPlacement[]> {
  const r = await callGateway<{ chart: ChartPlacement[] }>('chart', { profileId });
  return r.chart;
}

// ───────────── Porutham score (x/10) for cards and profiles ─────────────

export interface PoruthamCandidate {
  id: string;
  key: PoruthamKey;
}

/**
 * Porutham out of 10 between the viewer and each candidate, by id. One call for the whole feed (the engine does
 * up to 1,000 at once, from a lookup table, in under a millisecond). Missing ids = no score.
 */
export async function scorePoruthams(
  viewerKey: PoruthamKey,
  viewerGender: Gender,
  candidates: PoruthamCandidate[],
): Promise<Map<string, number>> {
  const out = new Map<string, number>();
  if (candidates.length === 0) return out;
  if (!ENGINE_ON) {
    for (const c of candidates) out.set(c.id, mockPorutham(viewerKey.nak, c.key.nak));
    return out;
  }
  const r = await callGateway<{ results: { id: string; score?: number }[] }>('score', {
    viewerKey,
    viewerRole: viewerGender === 'female' ? 'bride' : 'groom',
    candidates,
  });
  for (const x of r.results) if (typeof x.score === 'number') out.set(x.id, x.score);
  return out;
}

/**
 * Supabase mode: porutham x/10 for profiles the viewer may see, by id. The server reads both horoscopes and skips
 * anyone (viewer included) who doesn't follow astrology. Missing ids = no score.
 */
export async function scorePoruthamsById(viewerId: string, candidateIds: string[]): Promise<Map<string, number>> {
  const out = new Map<string, number>();
  if (candidateIds.length === 0) return out;
  const r = await callGateway<{ results: { id: string; score?: number }[] }>('score', { viewerId, candidateIds });
  for (const x of r.results) if (typeof x.score === 'number') out.set(x.id, x.score);
  return out;
}

/** "7.5/10" or "8/10". */
export function formatPorutham(score: number): string {
  return `${Number.isInteger(score) ? score : score.toFixed(1)}/10`;
}

// ───────────── Paid PDF reports ─────────────

export interface ReportResult {
  /** `reports/…` (Supabase) or an app-relative gateway path (demo); open with `openReport(path)`. */
  pdfPath: string;
}

export interface ReportPerson {
  name: string;
  gender: Gender;
  birth: BirthDetails;
}

/** The detailed porutham report for two people. Only after payment; the gateway checks the receipt. */
export async function requestPoruthamReport(
  a: ReportPerson,
  b: ReportPerson,
  language: ReportLanguage,
  receipt: PaymentReceipt,
): Promise<ReportResult> {
  if (!ENGINE_ON) throw new Error('Reports need the horoscope engine. See docs/HOROSCOPE_ENGINE.md.');
  const [bride, groom] = a.gender === 'female' ? [a, b] : [b, a];
  return callGateway<ReportResult>('porutham-report', {
    language,
    receipt,
    bride: toPerson(bride.birth, bride.name),
    groom: toPerson(groom.birth, groom.name),
  });
}

/** Supabase mode: the porutham report by profile ids; the server reads both birth details. */
export async function requestPoruthamReportById(
  viewerId: string,
  matchId: string,
  language: ReportLanguage,
  receipt: PaymentReceipt,
): Promise<ReportResult> {
  return callGateway<ReportResult>('porutham-report', { viewerId, matchId, language, receipt });
}

/** Supabase mode: the full horoscope report by profile id; the server reads the birth details. */
export async function requestFullReportById(
  profileId: string,
  language: ReportLanguage,
  receipt: PaymentReceipt,
): Promise<ReportResult> {
  return callGateway<ReportResult>('full-report', { profileId, language, receipt });
}

/** The detailed horoscope report (dasa bhukti timeline) for one profile. Only after payment. */
export async function requestFullReport(
  profileId: string,
  person: ReportPerson,
  language: ReportLanguage,
  receipt: PaymentReceipt,
): Promise<ReportResult> {
  if (!ENGINE_ON) throw new Error('Reports need the horoscope engine. See docs/HOROSCOPE_ENGINE.md.');
  return callGateway<ReportResult>('full-report', {
    profileId,
    language,
    receipt,
    person: { ...toPerson(person.birth, person.name), gender: person.gender },
  });
}

export const REPORT_PRODUCTS: Record<PaidReport, { title: string; blurb: string }> = {
  porutham_report: {
    title: 'Detailed porutham report',
    blurb: 'All 10 poruthams with their strength, and both rasi charts side by side. A PDF to share with your family and astrologer.',
  },
  full_report: {
    title: 'Detailed horoscope report',
    blurb: 'The full jathagam with planet positions and the dasa bhukti timeline, as a PDF.',
  },
};

// ───────────── demo helpers (engine off) ─────────────

/** Demo porutham (4–9 of 10), stable for the same pair of stars. NOT astrologically meaningful. */
function mockPorutham(a: number, b: number) {
  const [x, y] = [a, b].sort((p, q) => p - q);
  return (hash(`${x}|${y}`) % 6) + 4;
}

function hash(s: string) {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}
