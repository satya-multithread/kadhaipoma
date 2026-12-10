/**
 * chat-open { myProfileId, otherProfileId } → { guid }
 *
 * The family group chat for one accepted invite (CLAUDE.md: conversations live inside the other family's profile).
 *  1. Checks run as the caller, under RLS: the invite between the two profiles is accepted, and the caller is family
 *     of `myProfileId` (the bride/groom or an active linked relative; friends/well-wishers are refused).
 *  2. Both profiles must still be active (not paused, married, or hidden because their community isn't served yet).
 *  3. With the service role: private group `fam_<smaller id>_<larger id>` exists, and its members are exactly both
 *     profiles' brides/grooms (when on the app) and their active linked family, never well-wishers. Anyone no longer
 *     allowed (a revoked link, a well-wisher) is removed. Members get a label so each message shows who wrote it.
 * Users never create or join chat groups themselves; this function is the only way in.
 */
import { SupabaseClient } from 'npm:@supabase/supabase-js@2';
import { cc, firstName, HttpError, serve, upsertUser, uuid } from '../_shared/cometchat.ts';

// Mirrors SERVED_RELIGIONS in services/community.ts and religion_served() in the community_scope migration.
const SERVED = ['hindu', 'jain', 'sikh', 'buddhist'];
const served = (r: unknown) => {
  const s = String(r ?? '')
    .trim()
    .toLowerCase();
  return s === '' || SERVED.includes(s);
};

interface ProfileRow {
  id: string;
  full_name: string;
  gender: 'female' | 'male';
  status: string;
  religion: string | null;
  candidate_user_id: string | null;
}

interface LinkRow {
  profile_id: string;
  guardian_user_id: string;
  relationship: string;
  relationship_label: string | null;
}

interface Member {
  uid: string;
  name: string;
  profileId: string;
  role: string;
}

async function rpcTrue(user: SupabaseClient, fn: string, args: Record<string, string>): Promise<boolean> {
  const { data, error } = await user.rpc(fn, args);
  if (error) throw new HttpError(500, error.message);
  return data === true;
}

serve('chat-open', async ({ user, admin }, body) => {
  const mine = uuid(body.myProfileId);
  const other = uuid(body.otherProfileId);
  if (mine === other) throw new HttpError(400, 'Bad profile id');

  // 1. As the caller.
  if (!(await rpcTrue(user, 'accepted_between', { a: mine, b: other }))) {
    throw new HttpError(403, 'The conversation opens once an invite is accepted.');
  }
  if (!(await rpcTrue(user, 'is_family_of', { p: mine }))) {
    throw new HttpError(403, 'Only the family can see this conversation.');
  }

  // 2. Both profiles still open.
  const { data: profiles, error: pErr } = await admin
    .from('profiles')
    .select('id, full_name, gender, status, religion, candidate_user_id')
    .in('id', [mine, other]);
  if (pErr) throw new HttpError(500, pErr.message);
  const rows = (profiles ?? []) as ProfileRow[];
  if (rows.length !== 2) throw new HttpError(404, 'Profile not found');
  if (rows.some((p) => p.status !== 'active' || !served(p.religion))) {
    throw new HttpError(409, 'This profile isn’t available any more.');
  }

  // 3. Who belongs in the group.
  const { data: links, error: lErr } = await admin
    .from('family_links')
    .select('profile_id, guardian_user_id, relationship, relationship_label')
    .in('profile_id', [mine, other])
    .eq('status', 'active')
    .neq('relationship', 'other');
  if (lErr) throw new HttpError(500, lErr.message);

  const uids = new Set<string>();
  rows.forEach((p) => p.candidate_user_id && uids.add(p.candidate_user_id));
  ((links ?? []) as LinkRow[]).forEach((l) => uids.add(l.guardian_user_id));
  const { data: accounts, error: aErr } = await admin
    .from('accounts')
    .select('id, full_name')
    .in('id', [...uids]);
  if (aErr) throw new HttpError(500, aErr.message);
  const nameOf = new Map(
    ((accounts ?? []) as { id: string; full_name: string }[]).map((a) => [a.id, firstName(a.full_name)]),
  );

  const members = new Map<string, Member>();
  for (const p of rows) {
    if (p.candidate_user_id) {
      const role = p.gender === 'female' ? 'Bride' : 'Groom';
      members.set(p.candidate_user_id.toLowerCase(), {
        uid: p.candidate_user_id.toLowerCase(),
        name: `${nameOf.get(p.candidate_user_id) ?? firstName(p.full_name)} (${role.toLowerCase()})`,
        profileId: p.id,
        role,
      });
    }
  }
  for (const l of (links ?? []) as LinkRow[]) {
    const uid = l.guardian_user_id.toLowerCase();
    if (members.has(uid)) continue; // the bride/groom label wins
    const p = rows.find((r) => r.id === l.profile_id)!;
    const label = (l.relationship_label?.trim() || l.relationship).toLowerCase();
    members.set(uid, {
      uid,
      name: `${nameOf.get(l.guardian_user_id) ?? 'Family'} (${firstName(p.full_name)}’s ${label})`,
      profileId: p.id,
      role: label,
    });
  }

  for (const m of members.values()) {
    await upsertUser(m.uid, m.name, true, { profileId: m.profileId, role: m.role });
  }

  // The group (private: only this function adds people).
  const [a, b] = [mine, other].sort();
  const guid = `fam_${a}_${b}`;
  const [pa, pb] = [a, b].map((id) => rows.find((r) => r.id === id)!);
  const groupName = `${firstName(pa.full_name)} & ${firstName(pb.full_name)} · families`;
  const existing = await cc('GET', `/groups/${guid}`);
  if (existing.status === 404 || existing.code === 'ERR_GUID_NOT_FOUND') {
    const made = await cc('POST', '/groups', {
      guid,
      name: groupName,
      type: 'private',
      metadata: { profiles: [a, b] },
    });
    if (made.status >= 300 && made.code !== 'ERR_GUID_ALREADY_EXISTS') {
      console.error(`[chat-open] create group -> ${made.status} ${made.code}`);
      throw new HttpError(502, 'Chat isn’t available right now. Please try again.');
    }
  } else if (existing.status >= 300) {
    console.error(`[chat-open] get group -> ${existing.status} ${existing.code}`);
    throw new HttpError(502, 'Chat isn’t available right now. Please try again.');
  }

  // Members now in the group.
  const current = new Set<string>();
  for (let page = 1; page <= 10; page++) {
    const r = await cc('GET', `/groups/${guid}/members?perPage=100&page=${page}`);
    if (r.status >= 300) break;
    const list = (Array.isArray(r.data) ? r.data : []) as { uid?: string }[];
    list.forEach((m) => m.uid && current.add(m.uid.toLowerCase()));
    if (list.length < 100) break;
  }

  const toAdd = [...members.keys()].filter((u) => !current.has(u));
  if (toAdd.length) {
    const r = await cc('POST', `/groups/${guid}/members`, { participants: toAdd });
    if (r.status >= 300) {
      console.error(`[chat-open] add members -> ${r.status} ${r.code}`);
      throw new HttpError(502, 'Chat isn’t available right now. Please try again.');
    }
  }
  for (const u of current) {
    if (!members.has(u)) {
      const r = await cc('DELETE', `/groups/${guid}/members/${u}`);
      if (r.status >= 300) console.error(`[chat-open] remove member -> ${r.status} ${r.code}`);
    }
  }

  return { guid };
});
