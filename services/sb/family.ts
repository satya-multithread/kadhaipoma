import type { FamilyInvite, InviteFor, PendingInvite, Relationship, SignInMethod } from '@/types/domain';
import { check, rpc, supabase } from '../supabase';

interface InviteRow {
  id: string;
  profile_id: string;
  invited_by: string | null;
  invited_as: InviteFor;
  method: FamilyInvite['method'];
  identifier: string;
  code: string | null;
  expires_at: string | null;
  status: FamilyInvite['status'];
  created_at: string;
}

const toInvite = (r: InviteRow): FamilyInvite => ({
  id: r.id,
  profileId: r.profile_id,
  invitedBy: r.invited_by ?? '',
  invitedAs: r.invited_as,
  method: r.method,
  identifier: r.identifier,
  code: r.code ?? undefined,
  expiresAt: r.expires_at ?? undefined,
  status: r.status,
  createdAt: r.created_at,
});

export async function createInvite(
  profileId: string,
  invitedAs: InviteFor,
  method: SignInMethod | 'code',
  identifier = '',
): Promise<FamilyInvite> {
  return toInvite(
    await rpc<InviteRow>('create_invite', {
      p_profile: profileId,
      p_invited_as: invitedAs,
      p_method: method,
      p_identifier: identifier,
    }),
  );
}

export async function findInviteByCode(code: string): Promise<PendingInvite> {
  return rpc<PendingInvite>('find_invite_by_code', { p_code: code });
}

export async function findMyInvite(): Promise<PendingInvite | null> {
  return (await rpc<PendingInvite | null>('find_my_invite')) ?? null;
}

export async function listInvites(profileId: string): Promise<FamilyInvite[]> {
  const rows = check(
    await supabase()
      .from('family_invites')
      .select('*')
      .eq('profile_id', profileId)
      .eq('status', 'pending')
      .order('created_at', { ascending: false }),
  ) as InviteRow[];
  const now = new Date().toISOString();
  return rows.filter((r) => !r.expires_at || r.expires_at > now).map(toInvite);
}

export async function cancelInvite(inviteId: string): Promise<void> {
  check(await supabase().from('family_invites').update({ status: 'cancelled' }).eq('id', inviteId));
}

export async function claimOwnProfile(inviteId: string, fullName: string): Promise<void> {
  await rpc('claim_own_profile', { p_invite: inviteId, p_full_name: fullName });
}

export async function acceptInvite(
  inviteId: string,
  fullName: string,
  relationship: Relationship,
  label: string,
  about: string,
): Promise<void> {
  await rpc('accept_family_invite', {
    p_invite: inviteId,
    p_full_name: fullName,
    p_relationship: relationship,
    p_label: label,
    p_about: about,
  });
}
