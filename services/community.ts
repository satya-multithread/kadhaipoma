import type { Profile } from '@/types/domain';
import type { Lang } from '@/state/language';
import { USE_MOCKS, delay } from './config';
import { rpc } from './supabase';

/**
 * Who Kadhaipoma serves for now (founder, 2026-12-10): Hindu families, of every caste,
 * with caste no bar kept. Families of other religions are told politely that we haven't launched for their
 * community yet, and can ask to hear when we do (app/community.tsx). Not out of opposition to anyone or to
 * marriages across religions: it's about serving these families well first.
 *
 * The server keeps the same rule (`religion_served()`, latest in supabase/migrations/20261211000015_hindu_only.sql; and chat-open), so
 * old app builds can't get round it. To open for another community, change both lists together.
 */
// Narrowed to Hindu only (founder, 2026-12-11): sign-up offers Hindu and nothing else, like the study app.
export const SERVED_RELIGIONS = ['Hindu'];

/** True for a religion we serve, and for none given yet (the question is still to come). */
export function isServedReligion(religion?: string | null): boolean {
  const r = religion?.trim().toLowerCase();
  return !r || SERVED_RELIGIONS.some((x) => x.toLowerCase() === r);
}

/**
 * What the root gate does about a profile this person runs or follows:
 *   'paused' → it has another religion: only the "not yet launched for your community" screen shows;
 *   'ask'    → it has no religion yet (made before this rule): one question first, then carry on;
 *   'open'   → nothing to do.
 */
export function communityState(p: Pick<Profile, 'religion' | 'pausedBy'> | null | undefined): 'paused' | 'ask' | 'open' {
  if (!p) return 'open';
  if (p.pausedBy === 'community' || !isServedReligion(p.religion)) return 'paused';
  return p.religion?.trim() ? 'open' : 'ask';
}

/** Mock mode: who asked to hear when we open for their community. */
const mockWaitlist = new Map<string, { religion: string; language: Lang }>();

/** "Keep me updated": we write (by the email or phone they signed in with) when we open for their community. */
export async function joinCommunityWaitlist(userId: string, religion: string, language: Lang): Promise<void> {
  if (!USE_MOCKS) {
    await rpc('join_community_waitlist', { p_religion: religion, p_language: language });
    return;
  }
  await delay(300);
  mockWaitlist.set(userId, { religion, language });
}
