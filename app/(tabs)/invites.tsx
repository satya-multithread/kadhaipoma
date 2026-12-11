import { Ionicons } from '@expo/vector-icons';
import { useFocusEffect, useRouter } from 'expo-router';
import React, { useCallback, useMemo, useState } from 'react';
import { ActivityIndicator, Alert, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { InboxFilterSheet, type InboxFilter, NO_INBOX_FILTER, inboxFilterCount } from '@/components/InboxFilterSheet';
import { MatchAvatar } from '@/components/MatchCard';
import { TabScreen } from '@/components/TabScreen';
import { UnavailableRow } from '@/components/UnavailableRow';
import { NameWithBadge } from '@/components/VerifiedBadge';
import { Button, Card, EmptyState, Pill, ScreenHeader, type IconName, styles } from '@/components/ui';
import { colors, fonts, radius, space } from '@/constants/theme';
import { type ChatSummary, listChatSummaries } from '@/services/conversations';
import { formatPorutham } from '@/services/horoscope';
import { timeAgo } from '@/services/notifications';
import { useT } from '@/state/language';
import { useSession } from '@/state/session';
import { useShortlist } from '@/state/shortlist';
import { useMatchProfiles } from '@/state/useMatchProfiles';
import { useUnavailable } from '@/state/useUnavailable';
import type { MatchProfile, SentInterest } from '@/types/domain';

type Tab = 'received' | 'accepted' | 'chats' | 'pending';

const TABS: { key: Tab; label: string }[] = [
  { key: 'received', label: 'Received' },
  { key: 'accepted', label: 'Accepted' },
  { key: 'chats', label: 'Active chats' },
  { key: 'pending', label: 'Pending' },
];

/** From this many rows a tab also shows a search box (every tab always has Filter). */
const SEARCH_FROM = 5;

/** One line in a tab: the invite, the other family, whether we sent it, and the conversation if there is one. */
interface Row {
  invite: SentInterest;
  otherId: string;
  weSent: boolean;
  m: MatchProfile | undefined;
  chat?: ChatSummary;
}

/**
 * The Inbox tab (founder, 2026-12-11; it replaced the Received / Sent switch of "Invites"): four tabs, where
 * families spend most of their time.
 *   Received: invites waiting for our answer (Accept / Not now right there); the ones we answered "Not now" fold
 *     away at the bottom.
 *   Accepted: every accepted invite, whoever sent it.
 *   Active chats: accepted invites with a conversation, latest message first; a tap opens the conversation.
 *   Pending: invites we sent that are still waiting; the ones answered "Not now" fold away at the bottom.
 * Each tab has its own Filter (sort, with photo, verified, porutham, city, who sent it) and, once the list is long,
 * a search box. The bell still never announces a decline.
 */
export default function InboxTab() {
  const router = useRouter();
  const t = useT();
  const { session, activeProfile } = useSession();
  const { sent, received, waiting, decide, refresh } = useShortlist();
  const [tab, setTab] = useState<Tab>('received');
  const [filters, setFilters] = useState<Record<Tab, InboxFilter>>({
    received: NO_INBOX_FILTER,
    accepted: NO_INBOX_FILTER,
    chats: NO_INBOX_FILTER,
    pending: NO_INBOX_FILTER,
  });
  const [query, setQuery] = useState<Record<Tab, string>>({ received: '', accepted: '', chats: '', pending: '' });
  const [filterOpen, setFilterOpen] = useState(false);
  const [showAnswered, setShowAnswered] = useState(false);
  const [chats, setChats] = useState<Record<string, ChatSummary>>({});

  const userId = session?.userId;
  const mine = activeProfile?.id;
  // Reload invites and conversations each time the Inbox comes into view (e.g. after writing in a conversation).
  useFocusEffect(
    useCallback(() => {
      refresh().catch(() => {});
      if (userId && mine)
        listChatSummaries(userId, mine)
          .then(setChats)
          .catch(() => setChats({}));
    }, [userId, mine, refresh]),
  );

  const allIds = [...received.map((i) => i.fromProfileId), ...sent.map((i) => i.toProfileId)];
  const profiles = useMatchProfiles(allIds);
  // Families that paused or married since: "No longer available" in their place.
  const gone = useUnavailable(allIds);

  const rows = useMemo(() => {
    const p = profiles ?? {};
    const toRow = (invite: SentInterest, weSent: boolean): Row => {
      const otherId = weSent ? invite.toProfileId : invite.fromProfileId;
      return { invite, otherId, weSent, m: p[otherId], chat: chats[otherId] };
    };
    const rec = received.map((i) => toRow(i, false));
    const snt = sent.map((i) => toRow(i, true));
    const accepted = [...rec, ...snt].filter((r) => r.invite.status === 'accepted');
    return {
      received: rec.filter((r) => r.invite.status !== 'accepted'),
      accepted,
      chats: accepted.filter((r) => r.chat),
      pending: snt.filter((r) => r.invite.status !== 'accepted'),
    } satisfies Record<Tab, Row[]>;
  }, [profiles, received, sent, chats]);

  const f = filters[tab];
  const q = query[tab].trim().toLowerCase();
  const all = rows[tab];
  const shown = sortRows(
    all.filter((r) => keep(r, f, q)),
    f.sort,
    tab,
  );
  // Received and Pending: the open ones first, the ones answered "Not now" folded away below.
  const folds = tab === 'received' || tab === 'pending';
  const open = folds ? shown.filter((r) => r.invite.status === 'pending') : shown;
  const answered = folds ? shown.filter((r) => r.invite.status === 'declined') : [];
  const openCount = folds ? all.filter((r) => r.invite.status === 'pending').length : all.length;
  const filtersOn = inboxFilterCount(f) + (q ? 1 : 0);
  const cities = [...new Set(all.map((r) => r.m?.city).filter((c): c is string => !!c))].sort();

  const setF = (next: InboxFilter) => setFilters((cur) => ({ ...cur, [tab]: next }));
  const counts: Record<Tab, number> = {
    received: waiting.length,
    accepted: rows.accepted.length,
    chats: rows.chats.length,
    pending: rows.pending.filter((r) => r.invite.status === 'pending').length,
  };

  const renderRow = (r: Row) => {
    if (!r.m) {
      const name = gone[r.otherId];
      return name ? <UnavailableRow key={r.invite.id} name={name} /> : null;
    }
    const m = r.m;
    const toProfile = () => router.push({ pathname: '/profile/[id]', params: { id: m.id } });
    const toChat = () => router.push({ pathname: '/conversation/[id]', params: { id: m.id } });
    if (tab === 'chats' && r.chat) {
      return <ChatRow key={r.invite.id} m={m} chat={r.chat} mine={mine} onOpen={toChat} onProfile={toProfile} />;
    }
    return (
      <InviteCard
        key={r.invite.id}
        row={{ ...r, m }}
        canAnswer={!r.weSent && r.invite.status === 'pending' && !!decide?.allowed}
        onOpen={toProfile}
        onChat={r.invite.status === 'accepted' ? toChat : undefined}
      />
    );
  };

  return (
    <TabScreen
      header={<ScreenHeader title={t('Inbox')} />}
      below={
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          style={s.tabs}
          contentContainerStyle={s.tabsRow}
          accessibilityRole="tablist"
        >
          {TABS.map(({ key, label }) => {
            const on = tab === key;
            const n = counts[key];
            return (
              <Pressable
                key={key}
                onPress={() => {
                  setTab(key);
                  setShowAnswered(false);
                }}
                accessibilityRole="tab"
                accessibilityState={{ selected: on }}
                style={[s.tab, n > 0 && { paddingRight: 10 }, on && s.tabOn]}
              >
                <Text style={[s.tabText, on && { color: colors.text, fontFamily: fonts.display }]}>{t(label)}</Text>
                {n > 0 && (
                  <View style={[s.count, s.tabCount, key === 'received' ? s.countHot : on ? s.countOn : null]}>
                    <Text style={[s.countText, (key === 'received' || on) && { color: '#fff' }]}>{n}</Text>
                  </View>
                )}
              </Pressable>
            );
          })}
        </ScrollView>
      }
    >
      {/* "3 waiting for your answer" + Filter, as one quiet bar (not on an empty tab). */}
      {all.length > 0 && (
        <View style={s.bar}>
          <Text style={s.barText} numberOfLines={1}>
            {t(openCount === 1 ? SUMMARY_ONE[tab] : SUMMARY[tab], { n: openCount })}
          </Text>
          <Pressable
            onPress={() => setFilterOpen(true)}
            accessibilityRole="button"
            accessibilityLabel={t('Filter')}
            style={[s.filterBtn, filtersOn > 0 && { backgroundColor: colors.primarySoft, borderColor: colors.primary }]}
          >
            <Ionicons name="options-outline" size={18} color={colors.primary} />
            <Text style={s.filterText}>{t('Filter')}</Text>
            {filtersOn > 0 && (
              <View style={[s.count, s.countOn]}>
                <Text style={[s.countText, { color: '#fff' }]}>{filtersOn}</Text>
              </View>
            )}
          </Pressable>
        </View>
      )}

      {(all.length >= SEARCH_FROM || q) && (
        <View style={s.search}>
          <Ionicons name="search" size={18} color={colors.faint} />
          <TextInput
            value={query[tab]}
            onChangeText={(v) => setQuery((cur) => ({ ...cur, [tab]: v }))}
            placeholder={t('Search by name or city')}
            placeholderTextColor={colors.faint}
            style={s.searchInput}
            accessibilityLabel={t('Search by name or city')}
          />
          {query[tab] ? (
            <Pressable
              onPress={() => setQuery((cur) => ({ ...cur, [tab]: '' }))}
              hitSlop={10}
              accessibilityLabel={t('Clear')}
            >
              <Ionicons name="close-circle" size={18} color={colors.faint} />
            </Pressable>
          ) : null}
        </View>
      )}

      {inboxFilterCount(f) > 0 && <ActiveChips f={f} onChange={setF} />}

      {tab === 'received' && waiting.length > 0 && decide && !decide.allowed && (
        <Text style={[styles.muted, { fontSize: 14 }]}>{t(decide.reason, decide.params)}</Text>
      )}

      {profiles === null ? (
        <ActivityIndicator color={colors.primary} style={{ marginTop: space(8) }} />
      ) : all.length === 0 ? (
        <Empty tab={tab} onMatches={() => router.push('/matches')} />
      ) : shown.length === 0 ? (
        <EmptyState
          icon="options-outline"
          title={t('No one matches these filters')}
          text={t('Try removing a filter or two.')}
          action={{
            title: t('Clear filters'),
            icon: 'refresh',
            onPress: () => {
              setF(NO_INBOX_FILTER);
              setQuery((cur) => ({ ...cur, [tab]: '' }));
            },
          }}
        />
      ) : (
        <>
          {open.map(renderRow)}
          {folds && open.length === 0 && answered.length > 0 && (
            <Text style={[styles.muted, { textAlign: 'center' }]}>
              {t(tab === 'received' ? 'Nothing waiting for your answer.' : 'No invites waiting for an answer.')}
            </Text>
          )}
          {answered.length > 0 && (
            <Pressable
              onPress={() => setShowAnswered((v) => !v)}
              accessibilityRole="button"
              accessibilityState={{ expanded: showAnswered }}
              style={s.fold}
            >
              <Text style={s.foldText}>{t('Answered “Not now” ({n})', { n: answered.length })}</Text>
              <Ionicons name={showAnswered ? 'chevron-up' : 'chevron-down'} size={16} color={colors.muted} />
            </Pressable>
          )}
          {showAnswered && answered.map(renderRow)}
        </>
      )}

      {filterOpen && (
        <InboxFilterSheet
          visible
          value={f}
          cities={cities}
          showWho={tab === 'accepted' || tab === 'chats'}
          onClose={() => setFilterOpen(false)}
          onApply={(next) => {
            setF(next);
            setFilterOpen(false);
          }}
          countFor={(next) => all.filter((r) => keep(r, next, q)).length}
        />
      )}
    </TabScreen>
  );
}

const SUMMARY_ONE: Record<Tab, string> = {
  received: '1 waiting for your answer',
  accepted: '1 accepted',
  chats: '1 conversation',
  pending: '1 waiting for their answer',
};

const SUMMARY: Record<Tab, string> = {
  received: '{n} waiting for your answer',
  accepted: '{n} accepted',
  chats: '{n} conversations',
  pending: '{n} waiting for their answer',
};

function keep(r: Row, f: InboxFilter, q: string): boolean {
  const m = r.m;
  if (!m) return !q && inboxFilterCount(f) === 0; // "No longer available" rows only when nothing is narrowed
  if (q && !`${m.name} ${m.city} ${m.profession}`.toLowerCase().includes(q)) return false;
  if (f.photo && !m.hasPhoto) return false;
  if (f.verified && !m.verified) return false;
  if (f.porutham && (m.horoscopeMatch ?? 0) < 6) return false;
  if (f.city && m.city !== f.city) return false;
  if (f.who === 'them' && r.weSent) return false;
  if (f.who === 'us' && !r.weSent) return false;
  return true;
}

function sortRows(list: Row[], sort: InboxFilter['sort'], tab: Tab): Row[] {
  const when = (r: Row) =>
    tab === 'chats'
      ? (r.chat?.last.createdAt ?? '')
      : tab === 'accepted'
        ? (r.invite.respondedAt ?? r.invite.createdAt)
        : r.invite.createdAt;
  return [...list].sort((a, b) => {
    if (sort === 'porutham')
      return (b.m?.horoscopeMatch ?? -1) - (a.m?.horoscopeMatch ?? -1) || when(b).localeCompare(when(a));
    return sort === 'oldest' ? when(a).localeCompare(when(b)) : when(b).localeCompare(when(a));
  });
}

/** The filters in use, as chips with a ×, under the bar. */
function ActiveChips({ f, onChange }: { f: InboxFilter; onChange: (f: InboxFilter) => void }) {
  const t = useT();
  const chips: { label: string; clear: Partial<InboxFilter> }[] = [];
  if (f.sort !== 'newest')
    chips.push({ label: t(f.sort === 'oldest' ? 'Oldest first' : 'Best porutham'), clear: { sort: 'newest' } });
  if (f.photo) chips.push({ label: t('With photo'), clear: { photo: false } });
  if (f.verified) chips.push({ label: t('Verified'), clear: { verified: false } });
  if (f.porutham) chips.push({ label: t('Porutham 6+'), clear: { porutham: false } });
  if (f.city) chips.push({ label: t(f.city), clear: { city: null } });
  if (f.who !== 'all')
    chips.push({ label: t(f.who === 'them' ? 'They invited us' : 'We invited them'), clear: { who: 'all' } });
  return (
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space(2) }}>
      {chips.map((c) => (
        <Pressable
          key={c.label}
          onPress={() => onChange({ ...f, ...c.clear })}
          accessibilityRole="button"
          accessibilityLabel={t('Remove {name}', { name: c.label })}
          style={s.chip}
        >
          <Text style={s.chipText}>{c.label}</Text>
          <Ionicons name="close" size={14} color={colors.primary} />
        </Pressable>
      ))}
    </View>
  );
}

function Empty({ tab, onMatches }: { tab: Tab; onMatches: () => void }) {
  const t = useT();
  const e: Record<Tab, { icon: IconName; title: string; text: string }> = {
    received: {
      icon: 'mail-outline',
      title: 'No invites yet',
      text: 'When a family would like to talk, their invite shows here.',
    },
    accepted: {
      icon: 'checkmark-done-outline',
      title: 'Nothing accepted yet',
      text: 'When you or another family accept an invite, it shows here.',
    },
    chats: {
      icon: 'chatbubbles-outline',
      title: 'No conversations yet',
      text: 'Once an invite is accepted, write to the family. Your conversations show here.',
    },
    pending: {
      icon: 'paper-plane-outline',
      title: 'No invites sent yet',
      text: 'Tap Kadhaipoma? on a match to invite their family to talk.',
    },
  };
  const { icon, title, text } = e[tab];
  return (
    <EmptyState
      icon={icon}
      title={t(title)}
      text={t(text)}
      action={tab === 'pending' ? { title: t('See matches'), icon: 'people-outline', onPress: onMatches } : undefined}
    />
  );
}

/** One conversation: the family, who wrote last and what, and when. */
function ChatRow({
  m,
  chat,
  mine,
  onOpen,
  onProfile,
}: {
  m: MatchProfile;
  chat: ChatSummary;
  mine: string | undefined;
  onOpen: () => void;
  onProfile: () => void;
}) {
  const t = useT();
  const fromUs = chat.last.fromProfileId === mine;
  const who = fromUs ? t('You') : `${chat.last.authorName} (${t(chat.last.authorLabel)})`;
  return (
    <Pressable
      onPress={onOpen}
      accessibilityRole="button"
      accessibilityLabel={t('Open conversation with {name}', { name: m.name })}
      style={({ pressed }) => [s.chatRow, pressed && { opacity: 0.85 }]}
    >
      <Pressable onPress={onProfile} hitSlop={6} accessibilityLabel={t('Open {name}’s profile', { name: m.name })}>
        <MatchAvatar name={m.name} hasPhoto={m.hasPhoto} size={52} photoUri={m.photos[0]?.thumbUri} />
      </Pressable>
      <View style={{ flex: 1, gap: space(0.5) }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: space(2) }}>
          <NameWithBadge verified={m.verified} style={[styles.h2, { flex: 1 }]} numberOfLines={1}>
            {m.name}
          </NameWithBadge>
          <Text style={[styles.caption, { color: fromUs ? colors.muted : colors.primary }]}>
            {t(timeAgo(chat.last.createdAt))}
          </Text>
        </View>
        <Text style={[styles.caption, { color: colors.muted }]} numberOfLines={1}>
          {m.age} · {m.profession} · {t(m.city)}
        </Text>
        <Text style={[styles.body, { fontSize: 14, color: fromUs ? colors.muted : colors.text }]} numberOfLines={2}>
          <Text style={{ fontFamily: fonts.semibold }}>{who}: </Text>
          {chat.last.text}
        </Text>
      </View>
      <Ionicons name="chevron-forward" size={18} color={colors.faint} />
    </Pressable>
  );
}

interface InviteCardProps {
  row: Row & { m: MatchProfile };
  canAnswer: boolean;
  onOpen: () => void;
  onChat?: () => void;
}

/** One invite: the family, why, their own words, when, its status, and the answer or conversation buttons. */
function InviteCard({ row, canAnswer, onOpen, onChat }: InviteCardProps) {
  const t = useT();
  const { respond } = useShortlist();
  const [busy, setBusy] = useState<'yes' | 'no' | null>(null);
  const { invite, m, weSent } = row;

  async function answer(accept: boolean) {
    setBusy(accept ? 'yes' : 'no');
    try {
      await respond(invite.id, accept);
    } catch (e) {
      Alert.alert(t('Couldn’t do that'), e instanceof Error ? t(e.message) : String(e));
    } finally {
      setBusy(null);
    }
  }

  const status =
    invite.status === 'accepted'
      ? {
          text: t(weSent ? 'They accepted' : 'You accepted'),
          tone: 'green' as const,
          icon: 'checkmark-circle-outline' as const,
        }
      : invite.status === 'declined'
        ? { text: t('Not now'), tone: 'muted' as const, icon: undefined }
        : weSent
          ? { text: t('Waiting for them'), tone: 'muted' as const, icon: 'time-outline' as const }
          : { text: t('Waiting for you'), tone: 'gold' as const, icon: 'time-outline' as const };

  return (
    <Card style={{ gap: space(3), ...(invite.status === 'declined' ? { opacity: 0.75 } : {}) }}>
      <Pressable
        onPress={onOpen}
        accessibilityRole="button"
        accessibilityLabel={t('Open {name}’s profile', { name: m.name })}
        style={{ flexDirection: 'row', alignItems: 'center', gap: space(3) }}
      >
        <MatchAvatar name={m.name} hasPhoto={m.hasPhoto} size={56} photoUri={m.photos[0]?.thumbUri} />
        <View style={{ flex: 1, gap: space(0.5) }}>
          <NameWithBadge verified={m.verified} style={styles.h2} numberOfLines={1}>
            {m.name}, {m.age}
          </NameWithBadge>
          <Text style={styles.muted} numberOfLines={1}>
            {m.profession} · {t(m.city)}
          </Text>
          {m.horoscopeMatch != null && (
            <Text style={[styles.caption, { color: colors.accentInk, fontWeight: '700' }]}>
              {t('Porutham {score}', { score: formatPorutham(m.horoscopeMatch) })}
            </Text>
          )}
        </View>
        <Ionicons name="chevron-forward" size={18} color={colors.faint} />
      </Pressable>
      {(invite.reasons.length > 0 || invite.note) && (
        <View style={s.words}>
          {invite.reasons.length > 0 && (
            <Text style={[styles.caption, { color: colors.primary }]}>
              {invite.reasons.map((r) => t(r)).join(' · ')}
            </Text>
          )}
          {invite.note ? (
            <Text style={styles.body} numberOfLines={3}>
              “{invite.note}”
            </Text>
          ) : null}
        </View>
      )}
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
        <Pill text={status.text} tone={status.tone} icon={status.icon} />
        <Text style={[styles.caption, { color: colors.muted }]}>
          {t(timeAgo(invite.respondedAt ?? invite.createdAt))}
        </Text>
      </View>
      {canAnswer && (
        <View style={{ flexDirection: 'row', gap: space(3) }}>
          <Button
            title={t('Not now')}
            variant="secondary"
            onPress={() => answer(false)}
            loading={busy === 'no'}
            disabled={busy != null}
            style={{ flex: 1 }}
          />
          <Button
            title={t('Accept')}
            icon="checkmark"
            onPress={() => answer(true)}
            loading={busy === 'yes'}
            disabled={busy != null}
            style={{ flex: 1.3 }}
          />
        </View>
      )}
      {onChat && (
        <Button title={t('Open conversation')} icon="chatbubbles-outline" variant="secondary" onPress={onChat} />
      )}
    </Card>
  );
}

const s = StyleSheet.create({
  tabs: {
    marginHorizontal: -space(4),
    marginBottom: -space(3),
    marginTop: space(3),
    flexGrow: 0,
  },
  // All four fit on one line in English; longer languages scroll sideways.
  tabsRow: {
    flexGrow: 1,
    justifyContent: 'space-between',
    paddingLeft: space(4),
    paddingRight: space(5),
    gap: space(3.5),
  },
  tab: {
    minHeight: 44,
    justifyContent: 'center',
    paddingTop: space(1.5),
    paddingBottom: space(1),
    borderBottomWidth: 3,
    borderBottomColor: 'transparent',
  },
  tabOn: { borderBottomColor: colors.primary },
  tabText: { fontSize: 14, fontFamily: fonts.medium, color: colors.muted },
  // The count sits up at the label's corner, like the badge on the tab bar, so the four labels keep their room.
  tabCount: { position: 'absolute', top: 2, right: -10 },
  count: {
    minWidth: 18,
    height: 18,
    paddingHorizontal: 4,
    borderRadius: 9,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.primaryTint,
  },
  countHot: { backgroundColor: colors.primary },
  countOn: { backgroundColor: colors.primary },
  countText: { color: colors.muted, fontSize: 11, fontWeight: '800' },
  bar: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: space(3) },
  barText: { flex: 1, fontSize: 14, fontFamily: fonts.semibold, color: colors.text },
  filterBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space(1.5),
    minHeight: 40,
    paddingHorizontal: space(3),
    borderRadius: radius.pill,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
  },
  filterText: { fontSize: 14, fontFamily: fonts.semibold, color: colors.primary },
  search: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space(2),
    minHeight: 44,
    paddingHorizontal: space(3),
    borderRadius: radius.pill,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
  },
  searchInput: { flex: 1, fontSize: 14, color: colors.text, paddingVertical: space(2) },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space(1),
    paddingHorizontal: space(3),
    paddingVertical: space(1.5),
    borderRadius: radius.pill,
    backgroundColor: colors.primarySoft,
  },
  chipText: { fontSize: 13, fontFamily: fonts.medium, color: colors.primary },
  fold: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: space(1),
    minHeight: 44,
  },
  foldText: { fontSize: 14, fontFamily: fonts.medium, color: colors.muted },
  chatRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space(3),
    padding: space(3),
    borderRadius: radius.md,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
  },
  words: {
    gap: space(1),
    padding: space(3),
    borderRadius: radius.sm,
    backgroundColor: colors.bg,
    borderLeftWidth: 3,
    borderLeftColor: colors.primary,
  },
});
