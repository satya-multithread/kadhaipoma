import type { DecideRight, FamilyLink, Profile } from '@/types/domain';

/**
 * Who may do what on a profile (PLAN.md §1), as pure functions. The UI uses these to show or explain buttons;
 * Supabase RLS and RPCs enforce the same rules on the server (Phase 5). Hiding a button is never the security
 * boundary.
 */

interface ProfileAccess {
  profile: Pick<Profile, 'candidateUserId' | 'fullName'>;
  links: Pick<FamilyLink, 'guardianUserId' | 'status'>[];
}

/** The candidate themself, or an active linked guardian. */
export function isOnProfile(userId: string, { profile, links }: ProfileAccess): boolean {
  if (profile.candidateUserId === userId) return true;
  return links.some((l) => l.guardianUserId === userId && l.status === 'active');
}

/** Everyone on the profile can edit its biodata (candidate and guardians alike). */
export function canEditProfile(userId: string, access: ProfileAccess): boolean {
  return isOnProfile(userId, access);
}

/** Everyone on the profile shares one shortlist. */
export function canShortlist(userId: string, access: ProfileAccess): boolean {
  return isOnProfile(userId, access);
}

/**
 * `can_decide_for`: if the candidate is on the app, only they send interests (and later accept/decline).
 * If they aren't, the linked guardians decide.
 */
export function canDecideFor(userId: string, access: ProfileAccess): DecideRight {
  const { profile } = access;
  if (!isOnProfile(userId, access)) return { allowed: false, reason: 'You aren’t linked to this profile.' };
  if (profile.candidateUserId == null || profile.candidateUserId === userId) return { allowed: true };
  const first = profile.fullName.split(' ')[0];
  return {
    allowed: false,
    reason: `${first} is on the app, so only ${first} can send interests. Shortlist the profile and ${first} will see it.`,
  };
}
