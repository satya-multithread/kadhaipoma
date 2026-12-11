import type {
  AppNotification,
  ContactCard,
  ContactDetails,
  ConversationMessage,
  HiddenProfile,
  InterestCategory,
  InterestTag,
  SavedReport,
  SentInterest,
} from '@/types/domain';
import { check, currentUserId, rpc, supabase } from '../supabase';
import { accountNames } from './profiles';

// ───────────── Names of other profiles ─────────────

export interface ProfileName {
  id: string;
  full_name: string;
  status: 'active' | 'draft' | 'unavailable';
  verified: boolean;
}

export async function profileNames(ids: string[]): Promise<Map<string, ProfileName>> {
  const unique = [...new Set(ids)].filter(Boolean);
  if (unique.length === 0) return new Map();
  const rows = await rpc<ProfileName[]>('profile_names', { ids: unique });
  return new Map(rows.map((r) => [r.id, r]));
}

// ───────────── Favourites ─────────────

export async function listShortlist(profileId: string): Promise<string[]> {
  const rows = check(
    await supabase()
      .from('shortlists')
      .select('shortlisted_profile_id')
      .eq('for_profile_id', profileId)
      .order('created_at', { ascending: false }),
  ) as { shortlisted_profile_id: string }[];
  return rows.map((r) => r.shortlisted_profile_id);
}

export async function toggleShortlist(profileId: string, matchId: string): Promise<string[]> {
  const current = await listShortlist(profileId);
  if (current.includes(matchId)) {
    check(await supabase().from('shortlists').delete().eq('for_profile_id', profileId).eq('shortlisted_profile_id', matchId));
  } else {
    const me = await currentUserId();
    check(await supabase().from('shortlists').insert({ for_profile_id: profileId, shortlisted_profile_id: matchId, added_by: me }));
  }
  return listShortlist(profileId);
}

export async function suggestMatch(profileId: string, matchId: string): Promise<string[]> {
  const me = await currentUserId();
  check(
    await supabase()
      .from('shortlists')
      .upsert(
        { for_profile_id: profileId, shortlisted_profile_id: matchId, added_by: me, suggested_by: me },
        { onConflict: 'for_profile_id,shortlisted_profile_id' },
      ),
  );
  return listShortlist(profileId);
}

/** Who suggested each match: "Amma" or "Appa" for a parent, otherwise their first name. */
export async function listSuggestions(profileId: string): Promise<Record<string, string>> {
  const rows = check(
    await supabase()
      .from('shortlists')
      .select('shortlisted_profile_id, suggested_by')
      .eq('for_profile_id', profileId)
      .not('suggested_by', 'is', null),
  ) as { shortlisted_profile_id: string; suggested_by: string }[];
  if (rows.length === 0) return {};
  const links = check(
    await supabase().from('family_links').select('guardian_user_id, relationship').eq('profile_id', profileId),
  ) as { guardian_user_id: string; relationship: string }[];
  const names = await accountNames(rows.map((r) => r.suggested_by));
  const out: Record<string, string> = {};
  for (const r of rows) {
    const rel = links.find((l) => l.guardian_user_id === r.suggested_by)?.relationship;
    out[r.shortlisted_profile_id] =
      rel === 'mother' ? 'Amma' : rel === 'father' ? 'Appa' : (names.get(r.suggested_by)?.split(' ')[0] ?? 'Family');
  }
  return out;
}

// ───────────── Don't show ─────────────

export async function hideProfile(otherId: string): Promise<void> {
  const me = await currentUserId();
  check(await supabase().from('hidden_profiles').upsert({ user_id: me, hidden_id: otherId }, { onConflict: 'user_id,hidden_id', ignoreDuplicates: true }));
}

export async function unhideProfile(otherId: string): Promise<void> {
  const me = await currentUserId();
  check(await supabase().from('hidden_profiles').delete().eq('user_id', me).eq('hidden_id', otherId));
}

export async function listHidden(): Promise<HiddenProfile[]> {
  const me = await currentUserId();
  const rows = check(
    await supabase().from('hidden_profiles').select('hidden_id, created_at').eq('user_id', me).order('created_at', { ascending: false }),
  ) as { hidden_id: string; created_at: string }[];
  const names = await profileNames(rows.map((r) => r.hidden_id));
  return rows.map((r) => ({ id: r.hidden_id, name: names.get(r.hidden_id)?.full_name ?? 'A family', hiddenAt: r.created_at }));
}

// ───────────── Interests catalogue (hobbies) ─────────────

interface TagRow {
  id: number;
  category: InterestCategory;
  label: string;
  languages: string[];
  approved: boolean;
}

export async function listInterestTags(): Promise<InterestTag[]> {
  return check(await supabase().from('interest_tags').select('id, category, label, languages, approved').order('id')) as TagRow[];
}

export async function addCustomTag(category: InterestCategory, label: string): Promise<InterestTag> {
  const existing = check(
    await supabase().from('interest_tags').select('id, category, label, languages, approved').eq('category', category).ilike('label', label),
  ) as TagRow[];
  if (existing[0]) return existing[0];
  const me = await currentUserId();
  return check(
    await supabase()
      .from('interest_tags')
      .insert({ category, label, approved: false, created_by: me })
      .select('id, category, label, languages, approved')
      .single(),
  ) as TagRow;
}

export async function getProfileInterests(profileId: string): Promise<number[]> {
  const rows = check(await supabase().from('profile_interests').select('tag_id').eq('profile_id', profileId)) as { tag_id: number }[];
  return rows.map((r) => r.tag_id);
}

export async function setProfileInterests(profileId: string, tagIds: number[]): Promise<void> {
  const wanted = [...new Set(tagIds)];
  const current = await getProfileInterests(profileId);
  const remove = current.filter((id) => !wanted.includes(id));
  const add = wanted.filter((id) => !current.includes(id));
  if (remove.length) check(await supabase().from('profile_interests').delete().eq('profile_id', profileId).in('tag_id', remove));
  if (add.length) check(await supabase().from('profile_interests').insert(add.map((tag_id) => ({ profile_id: profileId, tag_id }))));
}

// ───────────── Invites between families ─────────────

interface InterestRow {
  id: string;
  from_profile_id: string;
  to_profile_id: string;
  sent_by: string | null;
  status: SentInterest['status'];
  reason: string;
  /** Since migration 010; older rows were backfilled from `reason`. */
  reasons: string[] | null;
  note: string | null;
  created_at: string;
  responded_at: string | null;
}

export const toInterest = (r: InterestRow): SentInterest => ({
  id: r.id,
  fromProfileId: r.from_profile_id,
  toProfileId: r.to_profile_id,
  sentBy: r.sent_by ?? '',
  status: r.status,
  reasons: r.reasons?.length ? r.reasons : [r.reason],
  note: r.note ?? undefined,
  createdAt: r.created_at,
  respondedAt: r.responded_at ?? undefined,
});

export async function listSentInterests(profileId: string): Promise<SentInterest[]> {
  const rows = check(await supabase().from('interests').select('*').eq('from_profile_id', profileId)) as InterestRow[];
  return rows.map(toInterest);
}

export async function listReceivedInterests(profileId: string): Promise<SentInterest[]> {
  const rows = check(
    await supabase().from('interests').select('*').eq('to_profile_id', profileId).order('created_at', { ascending: false }),
  ) as InterestRow[];
  return rows.map(toInterest);
}

export async function respondToInterest(profileId: string, interestId: string, accept: boolean): Promise<SentInterest> {
  return toInterest(await rpc<InterestRow>('respond_to_interest', { p_profile: profileId, p_interest: interestId, p_accept: accept }));
}

export async function sendInterest(from: string, to: string, reasons: string[], note: string): Promise<SentInterest> {
  return toInterest(await rpc<InterestRow>('send_interest', { p_from: from, p_to: to, p_reasons: reasons, p_note: note }));
}

export async function sentThisWeek(profileId: string): Promise<number> {
  const since = new Date(Date.now() - 7 * 86_400_000).toISOString();
  const { count, error } = await supabase()
    .from('interests')
    .select('id', { count: 'exact', head: true })
    .eq('from_profile_id', profileId)
    .gte('created_at', since);
  if (error) throw new Error(error.message);
  return count ?? 0;
}

/** Whether an invite between the two profiles (either way) was accepted. Only visible to people on one of them. */
export async function acceptedBetween(a: string, b: string): Promise<boolean> {
  const { count, error } = await supabase()
    .from('interests')
    .select('id', { count: 'exact', head: true })
    .eq('status', 'accepted')
    .or(`and(from_profile_id.eq.${a},to_profile_id.eq.${b}),and(from_profile_id.eq.${b},to_profile_id.eq.${a})`);
  if (error) throw new Error(error.message);
  return (count ?? 0) > 0;
}

// ───────────── Contacts ─────────────

interface ContactRow {
  person_name: string;
  relation: ContactDetails['relation'];
  phone: string;
  work: string | null;
}

export async function getOwnContact(profileId: string): Promise<ContactDetails | null> {
  const r = check(await supabase().from('profile_contacts').select('*').eq('profile_id', profileId).maybeSingle<ContactRow>());
  return r ? { personName: r.person_name, relation: r.relation, phone: r.phone, work: r.work ?? undefined } : null;
}

export async function saveContact(profileId: string, c: ContactDetails | null): Promise<void> {
  if (c === null) {
    check(await supabase().from('profile_contacts').delete().eq('profile_id', profileId));
    return;
  }
  check(
    await supabase()
      .from('profile_contacts')
      .upsert({ profile_id: profileId, person_name: c.personName, relation: c.relation, phone: c.phone, work: c.work ?? null }),
  );
}

export async function getContactCard(viewerProfileId: string, otherProfileId: string): Promise<ContactCard | null> {
  return (await rpc<ContactCard | null>('contact_card', { p_viewer: viewerProfileId, p_other: otherProfileId })) ?? null;
}

// ───────────── Conversations ─────────────

interface MessageRow {
  id: string;
  profile_a: string;
  profile_b: string;
  from_profile_id: string;
  author_user_id: string | null;
  author_name: string;
  author_label: string;
  text: string;
  created_at: string;
}

const toMessage = (r: MessageRow): ConversationMessage => ({
  id: r.id,
  pairKey: `${r.profile_a}|${r.profile_b}`,
  fromProfileId: r.from_profile_id,
  authorUserId: r.author_user_id,
  authorName: r.author_name,
  authorLabel: r.author_label,
  text: r.text,
  createdAt: r.created_at,
});

export async function listMessages(a: string, b: string): Promise<ConversationMessage[]> {
  const [lo, hi] = [a, b].sort();
  const rows = check(
    await supabase().from('conversation_messages').select('*').eq('profile_a', lo).eq('profile_b', hi).order('created_at'),
  ) as MessageRow[];
  return rows.map(toMessage);
}

/** The latest messages across every conversation of this profile, newest first (RLS keeps out well-wishers). */
export async function latestMessages(profileId: string, limit = 500): Promise<ConversationMessage[]> {
  const rows = check(
    await supabase()
      .from('conversation_messages')
      .select('*')
      .or(`profile_a.eq.${profileId},profile_b.eq.${profileId}`)
      .order('created_at', { ascending: false })
      .limit(limit),
  ) as MessageRow[];
  return rows.map(toMessage);
}

export async function sendMessage(mine: string, other: string, text: string): Promise<ConversationMessage> {
  return toMessage(await rpc<MessageRow>('send_message', { p_mine: mine, p_other: other, p_text: text }));
}

// ───────────── Bell ─────────────

/** Invites to this profile (not declined) and acceptances of its invites, with read marks for this account. */
export async function inviteNotifications(profileId: string): Promise<AppNotification[]> {
  const rows = check(
    await supabase()
      .from('interests')
      .select('*')
      .or(`to_profile_id.eq.${profileId},and(from_profile_id.eq.${profileId},status.eq.accepted)`),
  ) as InterestRow[];
  const others = rows.map((r) => (r.to_profile_id === profileId ? r.from_profile_id : r.to_profile_id));
  const [names, seen] = await Promise.all([profileNames(others), seenIds()]);
  const items: AppNotification[] = [];
  for (const r of rows) {
    if (r.to_profile_id === profileId && r.status !== 'declined') {
      const id = `invited-${r.id}`;
      const n = names.get(r.from_profile_id);
      items.push({ id, kind: 'invited', profileId: r.from_profile_id, name: n?.full_name ?? 'A family', verified: n?.verified, at: r.created_at, unread: !seen.has(id) });
    }
    if (r.from_profile_id === profileId && r.status === 'accepted') {
      const id = `accepted-${r.id}`;
      const n = names.get(r.to_profile_id);
      items.push({ id, kind: 'accepted', profileId: r.to_profile_id, name: n?.full_name ?? 'A family', verified: n?.verified, at: r.responded_at ?? r.created_at, unread: !seen.has(id) });
    }
  }
  return items;
}

export async function seenIds(): Promise<Set<string>> {
  const me = await currentUserId();
  const rows = check(await supabase().from('notifications_seen').select('notification_id').eq('user_id', me)) as { notification_id: string }[];
  return new Set(rows.map((r) => r.notification_id));
}

export async function markNotificationsRead(ids: string[]): Promise<void> {
  if (ids.length === 0) return;
  const me = await currentUserId();
  check(
    await supabase()
      .from('notifications_seen')
      .upsert(ids.map((id) => ({ user_id: me, notification_id: id })), { onConflict: 'user_id,notification_id', ignoreDuplicates: true }),
  );
}

// ───────────── Settings ─────────────

export async function getNotifyInvites(): Promise<boolean> {
  const me = await currentUserId();
  const r = check(await supabase().from('accounts').select('notify_invites').eq('id', me).maybeSingle<{ notify_invites: boolean }>());
  return r?.notify_invites ?? true;
}

export async function setNotifyInvites(on: boolean): Promise<void> {
  const me = await currentUserId();
  check(await supabase().from('accounts').update({ notify_invites: on }).eq('id', me));
}

// ───────────── Saved reports ─────────────

interface ReportRow {
  id: string;
  profile_id: string;
  product: SavedReport['product'];
  language: SavedReport['language'];
  pdf_path: string;
  match_profile_id: string | null;
  created_at: string;
}

export async function listSavedReports(profileId: string, matchId?: string): Promise<SavedReport[]> {
  let q = supabase().from('saved_reports').select('*').eq('profile_id', profileId);
  if (matchId !== undefined) q = q.eq('match_profile_id', matchId);
  const rows = check(await q.order('created_at', { ascending: false })) as ReportRow[];
  return rows.map((r) => ({
    id: r.id,
    profileId: r.profile_id,
    product: r.product,
    language: r.language,
    pdfPath: r.pdf_path,
    matchId: r.match_profile_id ?? undefined,
    createdAt: r.created_at,
  }));
}

export async function saveReport(
  profileId: string,
  product: SavedReport['product'],
  language: SavedReport['language'],
  pdfPath: string,
  matchId?: string,
): Promise<void> {
  let del = supabase().from('saved_reports').delete().eq('profile_id', profileId).eq('product', product).eq('language', language);
  del = matchId ? del.eq('match_profile_id', matchId) : del.is('match_profile_id', null);
  check(await del);
  check(
    await supabase()
      .from('saved_reports')
      .insert({ profile_id: profileId, product, language, pdf_path: pdfPath, match_profile_id: matchId ?? null }),
  );
}
