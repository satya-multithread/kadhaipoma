import Constants from 'expo-constants';
import { Platform } from 'react-native';
import { NAKSHATRA_SIGNS, RASI_SIGNS } from '@/constants/astro';
import type { BirthDetails, ChartPlacement, Gender, Horoscope, PaidReport, PoruthamKey, ReportLanguage } from '@/types/domain';
import { delay } from './config';
import type { PaymentReceipt } from './payments';

/**
 * Horoscope, porutham and the PDF reports, from the South Indian horoscope engine.
 *
 * The engine runs as its own service and needs a secret API key, so the app never calls it directly. It calls
 * the gateway (`app/api/horoscope/[action]+api.ts`), which holds the key server-side and adds it. Locally the
 * gateway runs inside the Expo dev server, so a phone on Expo Go (LAN or tunnel) reaches it through the same
 * address it loads the app from. Phase 5: the same calls move to a Supabase Edge Function; signatures stay.
 *
 * Switch it on with EXPO_PUBLIC_USE_HOROSCOPE_ENGINE=1 in .env.local (see docs/HOROSCOPE_ENGINE.md). Off, the
 * app uses deterministic demo values, as before.
 *
 * The engine never labels a match good or bad: it gives a score out of 10 and each porutham's strength only.
 * The app keeps it that way.
 */
export const ENGINE_ON = process.env.EXPO_PUBLIC_USE_HOROSCOPE_ENGINE === '1';

const CHEVVAI = 'Chevvai (Mangal) dosham';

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

async function callGateway<T>(action: string, body: object): Promise<T> {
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
    doshas: [
      { name: CHEVVAI, present: (seed >>> 5) % 4 === 0 },
      { name: 'Rahu–Ketu dosham', present: (seed >>> 7) % 5 === 0 },
    ],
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
    doshas: key.chevvai == null ? [] : [{ name: CHEVVAI, present: key.chevvai }],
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

/** "7.5/10" or "8/10". */
export function formatPorutham(score: number): string {
  return `${Number.isInteger(score) ? score : score.toFixed(1)}/10`;
}

// ───────────── Paid PDF reports ─────────────

export interface ReportResult {
  /** App-relative path; open with `reportUrl(path)`. */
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
    blurb: 'All 10 poruthams with their strength, Chevvai dosham and papasamyam for both, and dasa sandhi. A PDF to share with your family and astrologer.',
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
