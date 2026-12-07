import type { ChartPlacement, PaidReport, Profile, ReportLanguage, SavedReport } from '@/types/domain';
import { USE_MOCKS, delay } from './config';
import { getHoroscope } from './sb/profiles';
import * as sb from './sb/social';
import { db } from './mocks/db';
import { POOL_BIRTHS, MATCH_POOL } from './mocks/matches';
import {
  fetchChartById,
  fetchChartPositions,
  requestFullReport,
  requestFullReportById,
  requestPoruthamReport,
  requestPoruthamReportById,
  type ReportPerson,
  type ReportResult,
} from './horoscope';
import type { PaymentReceipt } from './payments';
import { usesAstrology } from './permissions';

/**
 * The paid PDF reports, by profile id. Screens never see anyone's exact birth details: this service looks them
 * up (mock: the in-memory data; Supabase: the horoscope Edge Function reads them on the server) and asks the engine.
 */

/** Whether this profile shares its horoscope (horoscope matching on). */
function sharesHoroscope(profileId: string): boolean {
  const own = db.profiles.get(profileId);
  if (own) return usesAstrology(own);
  return usesAstrology(MATCH_POOL.find((p) => p.id === profileId));
}

function personFor(profileId: string): ReportPerson | null {
  if (!sharesHoroscope(profileId)) return null; // horoscope matching off: no chart or report, ever
  const own = db.profiles.get(profileId);
  const ownBirth = db.birthDetails.get(profileId);
  if (own && ownBirth) return { name: own.fullName, gender: own.gender, birth: ownBirth };
  const pool = MATCH_POOL.find((p) => p.id === profileId);
  const poolBirth = POOL_BIRTHS[profileId];
  if (pool && poolBirth) return { name: pool.name, gender: pool.gender, birth: poolBirth };
  return null;
}

/**
 * Another profile's rasi and navamsa chart, only when someone taps "View chart". Returns positions only, never the
 * birth details, and keeps nothing. Anyone who can see the profile may view it (founder, 2026-12-06).
 */
export async function viewProfileChart(profileId: string): Promise<ChartPlacement[]> {
  if (!USE_MOCKS) {
    // Own profile: the chart is kept with it. Another family's: worked out on the server, nothing kept.
    const kept = (await getHoroscope(profileId))?.chart;
    if (kept) return kept;
    return fetchChartById(profileId);
  }
  if (!sharesHoroscope(profileId)) throw new Error('This family doesn’t use horoscope matching.');
  const kept = db.horoscopes.get(profileId)?.chart;
  if (kept) return kept; // a profile on the app already has its own chart
  const person = personFor(profileId);
  if (!person) throw new Error('This profile has no birth details yet.');
  return fetchChartPositions(person.birth);
}

/** Whether a detailed porutham report can be made for this pair (both need birth details). */
export function canMakePoruthamReport(viewer: Profile, matchId: string): boolean {
  if (!usesAstrology(viewer)) return false;
  if (!USE_MOCKS) return true; // the server checks both birth details and both astrology choices
  return !!personFor(viewer.id) && !!personFor(matchId);
}

export async function getPoruthamReport(
  viewer: Profile,
  matchId: string,
  language: ReportLanguage,
  receipt: PaymentReceipt,
): Promise<ReportResult> {
  if (!USE_MOCKS) {
    const r = await requestPoruthamReportById(viewer.id, matchId, language, receipt);
    await sb.saveReport(viewer.id, 'porutham_report', language, r.pdfPath, matchId);
    return r;
  }
  const me = personFor(viewer.id);
  const them = personFor(matchId);
  if (!me) throw new Error('Add your birth details first.');
  if (!them) throw new Error('This profile has no birth details yet.');
  const r = await requestPoruthamReport(me, them, language, receipt);
  save(viewer.id, 'porutham_report', language, r.pdfPath, matchId);
  return r;
}

export async function getFullReport(
  profile: Profile,
  language: ReportLanguage,
  receipt: PaymentReceipt,
): Promise<ReportResult> {
  if (!USE_MOCKS) {
    if (!usesAstrology(profile)) throw new Error('Add the birth details first.');
    const r = await requestFullReportById(profile.id, language, receipt);
    await sb.saveReport(profile.id, 'full_report', language, r.pdfPath);
    return r;
  }
  const me = personFor(profile.id);
  if (!me) throw new Error('Add the birth details first.');
  const r = await requestFullReport(profile.id, me, language, receipt);
  save(profile.id, 'full_report', language, r.pdfPath);
  return r;
}

/** Reports this profile has paid for, newest first. Phase 5: a `saved_reports` table under RLS. */
export async function listSavedReports(profileId: string, matchId?: string): Promise<SavedReport[]> {
  if (!USE_MOCKS) return sb.listSavedReports(profileId, matchId);
  await delay(80);
  return db.savedReports
    .filter((r) => r.profileId === profileId && (matchId === undefined || r.matchId === matchId))
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

function save(profileId: string, product: PaidReport, language: ReportLanguage, pdfPath: string, matchId?: string) {
  // One saved copy per report and language: buying the same one again replaces it.
  db.savedReports = db.savedReports.filter(
    (r) => !(r.profileId === profileId && r.product === product && r.language === language && r.matchId === matchId),
  );
  db.savedReports.push({
    id: `rep-${Date.now().toString(36)}`,
    profileId,
    product,
    language,
    pdfPath,
    matchId,
    createdAt: new Date().toISOString(),
  });
}
