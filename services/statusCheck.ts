import type { CheckAnswer, Profile } from '@/types/domain';
import { USE_MOCKS, delay } from './config';
import { rpc } from './supabase';
import { getProfile } from './sb/profiles';
import { db } from './mocks/db';
import { canAnswerStatusCheck } from './permissions';

/**
 * The quarterly "Are you still looking?" check (founder, 2026-12-07), so families who married or stopped looking
 * don't stay in other families' feeds.
 *
 *   - Due: nobody on the profile (bride/groom or family; well-wishers don't count) has opened the app for 60+ days,
 *     and the last check was 90+ days ago (or never).
 *   - Asked: a card at the top of Matches and a bell notification. Answers: Still looking · Got married · Pause.
 *   - No answer in 30 days: the profile pauses itself. Opening the app and tapping "Still looking" brings it back.
 *
 * Mock: `runQuarterlyCheck` runs on demand (dev button in Settings). Phase 5: a pg_cron job or scheduled edge
 * function runs it, sends a push notification and an email with signed one-tap links (PLAN.md Phase 5).
 */

const DAY = 24 * 3600_000;
export const INACTIVE_DAYS = 60;
export const CHECK_EVERY_DAYS = 90;
export const ANSWER_WITHIN_DAYS = 30;

const daysSince = (iso: string | undefined, now: Date) =>
  iso ? (now.getTime() - new Date(iso).getTime()) / DAY : Number.POSITIVE_INFINITY;

/** Whether the check should ask this profile now. Only published profiles in the feed are asked. */
export function isDueForCheck(
  profile: Pick<Profile, 'status' | 'lastActiveAt' | 'lastCheckAt' | 'checkAskedAt' | 'createdAt'>,
  now: Date,
): boolean {
  if (profile.status !== 'active') return false;
  if (isAwaitingAnswer(profile)) return false;
  const lastSeen = profile.lastActiveAt ?? profile.createdAt;
  const lastCheck = profile.lastCheckAt ?? profile.checkAskedAt;
  return daysSince(lastSeen, now) >= INACTIVE_DAYS && daysSince(lastCheck, now) >= CHECK_EVERY_DAYS;
}

/** Asked and not answered yet: the card and the bell show the question. */
export function isAwaitingAnswer(profile: Pick<Profile, 'checkAskedAt' | 'lastCheckAt'>): boolean {
  if (!profile.checkAskedAt) return false;
  return !profile.lastCheckAt || profile.lastCheckAt < profile.checkAskedAt;
}

export interface QuarterlyRun {
  asked: string[];
  paused: string[];
}

/**
 * The scheduled job: asks every due profile (mock: the bell and the Matches card pick it up), and pauses
 * profiles that left the question unanswered for 30 days.
 */
export async function runQuarterlyCheck(now: Date = new Date()): Promise<QuarterlyRun> {
  // Supabase: a daily server job runs the check; the app never does.
  if (!USE_MOCKS) return { asked: [], paused: [] };
  await delay(150);
  return runNow(now);
}

function runNow(now: Date): QuarterlyRun {
  const out: QuarterlyRun = { asked: [], paused: [] };
  for (const p of db.profiles.values()) {
    if (p.status === 'active' && isAwaitingAnswer(p) && daysSince(p.checkAskedAt, now) >= ANSWER_WITHIN_DAYS) {
      db.profiles.set(p.id, { ...p, status: 'paused', pausedBy: 'no_answer' });
      out.paused.push(p.id);
    } else if (isDueForCheck(p, now)) {
      db.profiles.set(p.id, { ...p, checkAskedAt: now.toISOString() });
      out.asked.push(p.id);
    }
  }
  return out;
}

/** Signing in or opening the app counts as activity on every profile this person runs (not as a well-wisher). */
export async function markActive(userId: string, now: Date = new Date()): Promise<void> {
  if (!USE_MOCKS) return rpc('mark_active');
  for (const p of db.profiles.values()) {
    if (canAnswerStatusCheck(userId, access(p.id))) db.profiles.set(p.id, { ...p, lastActiveAt: now.toISOString() });
  }
}

/**
 * Still looking: back in the feed (even if it had paused itself). Got married: hidden for good, unless undone in
 * Settings. Pause: hidden until they switch it back on in Settings.
 */
export async function answerStatusCheck(userId: string, profileId: string, answer: CheckAnswer): Promise<Profile> {
  if (!USE_MOCKS) return statusRpc(profileId, answer);
  await delay(200);
  const p = guard(userId, profileId);
  const next: Profile = {
    ...p,
    lastCheckAt: new Date().toISOString(),
    checkAnswer: answer,
    status: answer === 'still_looking' ? 'active' : answer,
    pausedBy: answer === 'paused' ? 'family' : undefined,
  };
  db.profiles.set(profileId, next);
  return next;
}

/** The optional "Was it through Kadhaipoma?" after marking married. */
export async function saveMarriedThroughUs(userId: string, profileId: string, yes: boolean): Promise<void> {
  if (!USE_MOCKS) {
    await statusRpc(profileId, 'married_through_us', yes);
    return;
  }
  await delay(100);
  const p = guard(userId, profileId);
  db.profiles.set(profileId, { ...p, marriedThroughUs: yes });
}

/** Settings → "Pause my profile". Off brings it back to the feed. */
export async function setPaused(userId: string, profileId: string, on: boolean): Promise<Profile> {
  if (!USE_MOCKS) return statusRpc(profileId, 'pause', on);
  await delay(150);
  const p = guard(userId, profileId);
  const next: Profile = on
    ? { ...p, status: 'paused', pausedBy: 'family' }
    : { ...p, status: 'active', pausedBy: undefined, lastCheckAt: new Date().toISOString(), checkAnswer: 'still_looking' };
  db.profiles.set(profileId, next);
  return next;
}

/** Settings → "Marked as married · Undo": back in the feed. */
export async function undoMarried(userId: string, profileId: string): Promise<Profile> {
  if (!USE_MOCKS) return statusRpc(profileId, 'undo_married');
  await delay(150);
  const p = guard(userId, profileId);
  const next: Profile = { ...p, status: 'active', checkAnswer: 'still_looking', marriedThroughUs: undefined };
  db.profiles.set(profileId, next);
  return next;
}

// ───────────── helpers ─────────────

/** Supabase: the status change runs on the server, which checks the caller is the profile's own family. */
async function statusRpc(profileId: string, action: string, flag?: boolean): Promise<Profile> {
  await rpc('set_profile_status', { p_id: profileId, p_action: action, p_flag: flag ?? null });
  return getProfile(profileId);
}

function access(profileId: string) {
  const profile = db.profiles.get(profileId);
  if (!profile) throw new Error('Profile not found');
  return { profile, links: db.familyLinks.filter((l) => l.profileId === profileId) };
}

function guard(userId: string, profileId: string): Profile {
  const a = access(profileId);
  if (!canAnswerStatusCheck(userId, a)) throw new Error('Only the family running this profile can change this.');
  return a.profile;
}

// Mock: as if this morning's run already happened, so the demo profile that's due (Divya) is asked.
if (USE_MOCKS) runNow(new Date());
