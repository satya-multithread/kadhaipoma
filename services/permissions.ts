import type { Account, DecideRight, FamilyLink, Profile } from '@/types/domain';

/**
 * Who may do what on a profile (PLAN.md §1), as pure functions. The UI uses these to show or explain buttons;
 * Supabase RLS and RPCs enforce the same rules on the server (Phase 5). Hiding a button is never the security
 * boundary.
 */

interface ProfileAccess {
  profile: Pick<Profile, 'candidateUserId' | 'fullName'>;
  links: Pick<FamilyLink, 'guardianUserId' | 'status' | 'relationship'>[];
}

/** The candidate themself, or an active linked guardian. */
export function isOnProfile(userId: string, { profile, links }: ProfileAccess): boolean {
  if (profile.candidateUserId === userId) return true;
  return links.some((l) => l.guardianUserId === userId && l.status === 'active');
}

/**
 * A friend or well-wisher (relationship `other`) is on the profile to view it and recommend matches only
 * (founder, 2026-12-06): no editing, no inviting others, no sending or answering interests.
 */
export function isWellWisher(userId: string, { profile, links }: ProfileAccess): boolean {
  if (profile.candidateUserId === userId) return false;
  return links.some((l) => l.guardianUserId === userId && l.status === 'active' && l.relationship === 'other');
}

/** The candidate and family can edit the biodata; friends and well-wishers can't. */
export function canEditProfile(userId: string, access: ProfileAccess): boolean {
  return isOnProfile(userId, access) && !isWellWisher(userId, access);
}

/** The candidate and family can invite more people; friends and well-wishers can't. */
export function canInvite(userId: string, access: ProfileAccess): boolean {
  return isOnProfile(userId, access) && !isWellWisher(userId, access);
}

/** Everyone on the profile shares one shortlist; for a friend or well-wisher, shortlisting is how they recommend. */
export function canShortlist(userId: string, access: ProfileAccess): boolean {
  return isOnProfile(userId, access);
}

/**
 * Who may write in the conversation with a family whose invite was accepted: the candidate and the family, not
 * friends/well-wishers (they only view and recommend). The other side's members follow the same rule.
 * Phase 5: RLS lets only members of the two accepted profiles read or write the conversation.
 */
export function canChat(userId: string, access: ProfileAccess): boolean {
  return isOnProfile(userId, access) && !isWellWisher(userId, access);
}

/**
 * Profile settings (horoscope matching, caste no bar): the candidate and family, not friends/well-wishers.
 * Phase 5: the same check in RLS on the settings columns of `profiles`.
 */
export function canChangeSettings(userId: string, access: ProfileAccess): boolean {
  return isOnProfile(userId, access) && !isWellWisher(userId, access);
}

/**
 * Delete account: the account owner (the bride/groom or a linked family member). A friend or well-wisher leaves
 * by signing out; they can't delete a profile they don't run.
 */
export function canDeleteAccount(userId: string, access: ProfileAccess): boolean {
  return isOnProfile(userId, access) && !isWellWisher(userId, access);
}

/**
 * The quarterly "still looking?" check, pausing the profile and marking it married: the candidate and family,
 * not friends/well-wishers (they never see the question). Phase 5: RLS lets only the profile's own family change
 * `profiles.status`.
 */
export function canAnswerStatusCheck(userId: string, access: ProfileAccess): boolean {
  return isOnProfile(userId, access) && !isWellWisher(userId, access);
}

/** Horoscope matching is on unless the profile switched it off (founder, 2026-12-07). */
export function usesAstrology(p: { usesAstrology?: boolean } | null | undefined): boolean {
  return p?.usesAstrology !== false;
}

/**
 * `can_decide_for`: if the candidate is on the app, only they send interests (and later accept/decline).
 * If they aren't, the linked guardians decide.
 */
export function canDecideFor(userId: string, access: ProfileAccess): DecideRight {
  const { profile } = access;
  if (!isOnProfile(userId, access)) return { allowed: false, reason: 'You aren’t linked to this profile.' };
  if (isWellWisher(userId, access)) {
    return {
      allowed: false,
      reason: 'Friends and well-wishers can’t send invites. Tap the heart to recommend a profile to the family.',
    };
  }
  if (profile.candidateUserId == null || profile.candidateUserId === userId) return { allowed: true };
  const first = profile.fullName.split(' ')[0];
  return {
    allowed: false,
    reason: '{name} is on the app, so only {name} can send invites and answer them. Tap “Suggest to {name}” and {name} will see it in Favourites.',
    params: { name: first },
  };
}

/**
 * "Add another son or daughter" (founder, 2026-12-07): only a parent who runs a profile (a family_guardian
 * account linked as father or mother) may start a second child's profile on the same account. Candidates,
 * siblings, relatives and well-wishers can't.
 */
export function canAddChildProfile(
  account: Pick<Account, 'role'> | null | undefined,
  myLinks: Pick<FamilyLink, 'status' | 'relationship'>[],
): boolean {
  if (account?.role !== 'family_guardian') return false;
  return myLinks.some((l) => l.status === 'active' && (l.relationship === 'father' || l.relationship === 'mother'));
}

/** Who a family member's "Suggest" goes to, when they can't send invites themselves. */
export interface SuggestTarget {
  /** 'candidate': the bride/groom is on the app and sends invites. 'family': a well-wisher suggests to the family. */
  who: 'candidate' | 'family';
  /** The bride/groom's first name. */
  name: string;
}

/**
 * Parents (and well-wishers) who can't send invites suggest a match instead (founder, 2026-12-07): it goes into
 * Favourites with "Suggested by Amma", and the card says who sends invites. Null when this user sends them.
 */
export function suggestTarget(userId: string, access: ProfileAccess): SuggestTarget | null {
  if (!isOnProfile(userId, access) || canDecideFor(userId, access).allowed) return null;
  const { profile } = access;
  const name = profile.fullName.split(' ')[0];
  return { who: profile.candidateUserId && profile.candidateUserId !== userId ? 'candidate' : 'family', name };
}

/**
 * Contact details of another family: only someone on the viewing profile, and only once an invite between the
 * two profiles is accepted (either side sent it). Phase 5: RLS on `profile_contacts` joins accepted interests.
 */
export function canSeeContact(userId: string, viewer: ProfileAccess, inviteAccepted: boolean): boolean {
  return inviteAccepted && isOnProfile(userId, viewer);
}
