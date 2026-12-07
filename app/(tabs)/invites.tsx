import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import React, { useState } from 'react';
import { ActivityIndicator, Alert, Pressable, StyleSheet, Text, View } from 'react-native';
import { MatchAvatar } from '@/components/MatchCard';
import { TabScreen } from '@/components/TabScreen';
import { UnavailableRow } from '@/components/UnavailableRow';
import { NameWithBadge } from '@/components/VerifiedBadge';
import { Button, Card, EmptyState, Pill, ScreenHeader, styles } from '@/components/ui';
import { colors, radius, space } from '@/constants/theme';
import { formatPorutham } from '@/services/horoscope';
import { timeAgo } from '@/services/notifications';
import { useT } from '@/state/language';
import { useShortlist } from '@/state/shortlist';
import { useMatchProfiles } from '@/state/useMatchProfiles';
import { useUnavailable } from '@/state/useUnavailable';
import type { MatchProfile, SentInterest } from '@/types/domain';

type Side = 'received' | 'sent';

/** Waiting first, then accepted, then "Not now"; newest first within each. */
const ORDER: Record<SentInterest['status'], number> = { pending: 0, accepted: 1, declined: 2 };
const byAttention = (a: SentInterest, b: SentInterest) =>
  ORDER[a.status] - ORDER[b.status] || b.createdAt.localeCompare(a.createdAt);

/**
 * The Invites tab (founder, 2026-12-07; it replaced the Common room tab): every invite this profile received and
 * sent, under a Received / Sent switch. Each row shows the family, their reason and words, the date and a quiet
 * status: Waiting · Accepted (opens their profile, where the conversation is) · Not now. Waiting received invites
 * keep Accept / Not now right there. The bell still never announces a decline.
 */
export default function InvitesTab() {
  const router = useRouter();
  const t = useT();
  const { sent, received, waiting, decide } = useShortlist();
  const [side, setSide] = useState<Side>('received');

  const list = [...(side === 'received' ? received : sent)].sort(byAttention);
  const otherOf = (i: SentInterest) => (side === 'received' ? i.fromProfileId : i.toProfileId);
  const allIds = [...received.map((i) => i.fromProfileId), ...sent.map((i) => i.toProfileId)];
  const profiles = useMatchProfiles(allIds);
  // Families that paused or married since: "No longer available" in their place.
  const gone = useUnavailable(allIds);
  const open = (id: string) => router.push({ pathname: '/profile/[id]', params: { id } });

  return (
    <TabScreen header={<ScreenHeader title={t('Invites')} subtitle={t('Every invite you sent and received.')} />}>
      <View style={s.switch} accessibilityRole="tablist">
        {(['received', 'sent'] as const).map((key) => {
          const on = side === key;
          return (
            <Pressable
              key={key}
              onPress={() => setSide(key)}
              accessibilityRole="tab"
              accessibilityState={{ selected: on }}
              style={[s.switchItem, on && { backgroundColor: colors.primary }]}
            >
              <Text style={[s.switchText, { color: on ? '#fff' : colors.primary }]}>
                {t(key === 'received' ? 'Received' : 'Sent')}
              </Text>
              {key === 'received' && waiting.length > 0 && (
                <View style={[s.count, on && { backgroundColor: colors.gold }]}>
                  <Text style={[s.countText, on && { color: colors.primaryDark }]}>{waiting.length}</Text>
                </View>
              )}
            </Pressable>
          );
        })}
      </View>

      {side === 'received' && waiting.length > 0 && decide && !decide.allowed && (
        <Text style={[styles.muted, { fontSize: 14 }]}>{t(decide.reason, decide.params)}</Text>
      )}

      {profiles === null ? (
        <ActivityIndicator color={colors.primary} style={{ marginTop: space(8) }} />
      ) : list.length === 0 ? (
        side === 'received' ? (
          <EmptyState
            icon="mail-outline"
            title={t('No invites yet')}
            text={t('When a family would like to talk, their invite shows here.')}
          />
        ) : (
          <EmptyState
            icon="paper-plane-outline"
            title={t('No invites sent yet')}
            text={t('Tap Kadhaipoma? on a match to invite their family to talk.')}
            action={{ title: t('See matches'), icon: 'people-outline', onPress: () => router.push('/matches') }}
          />
        )
      ) : (
        list.map((i) => {
          const m = profiles[otherOf(i)];
          if (!m) {
            const name = gone[otherOf(i)];
            return name ? <UnavailableRow key={i.id} name={name} /> : null;
          }
          return (
            <InviteCard
              key={i.id}
              invite={i}
              m={m}
              canAnswer={side === 'received' && i.status === 'pending' && !!decide?.allowed}
              onOpen={() => open(m.id)}
            />
          );
        })
      )}
    </TabScreen>
  );
}

interface InviteCardProps {
  invite: SentInterest;
  m: MatchProfile;
  canAnswer: boolean;
  onOpen: () => void;
}

/** One invite: the family, why, their own words, when, its status, and (received, waiting) the answer buttons. */
function InviteCard({ invite, m, canAnswer, onOpen }: InviteCardProps) {
  const t = useT();
  const { respond } = useShortlist();
  const [busy, setBusy] = useState<'yes' | 'no' | null>(null);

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
      ? { text: t('Accepted'), tone: 'green' as const, icon: 'chatbubbles-outline' as const }
      : invite.status === 'declined'
        ? { text: t('Not now'), tone: 'muted' as const, icon: undefined }
        : { text: t('Waiting'), tone: 'gold' as const, icon: 'time-outline' as const };

  return (
    <Card style={{ gap: space(3), ...(invite.status === 'declined' ? { opacity: 0.75 } : {}) }}>
      <Pressable
        onPress={onOpen}
        accessibilityRole="button"
        accessibilityLabel={t('Open {name}’s profile', { name: m.name })}
        style={{ flexDirection: 'row', alignItems: 'center', gap: space(3) }}
      >
        <MatchAvatar name={m.name} hasPhoto={m.hasPhoto} size={52} photoUri={m.photos[0]?.thumbUri} />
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
      <View style={s.words}>
        <Text style={[styles.caption, { color: colors.accentInk, fontWeight: '700' }]}>{t(invite.reason)}</Text>
        {invite.note ? <Text style={styles.body}>“{invite.note}”</Text> : null}
      </View>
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
    </Card>
  );
}

const s = StyleSheet.create({
  switch: {
    flexDirection: 'row',
    borderRadius: radius.pill,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
    padding: 3,
  },
  switchItem: {
    flex: 1,
    flexDirection: 'row',
    gap: space(2),
    minHeight: 44,
    borderRadius: radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  switchText: { fontSize: 16, fontWeight: '700' },
  count: {
    minWidth: 22,
    height: 22,
    paddingHorizontal: 6,
    borderRadius: 11,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.primary,
  },
  countText: { color: '#fff', fontSize: 12, fontWeight: '800' },
  words: {
    gap: space(1),
    padding: space(3),
    borderRadius: radius.sm,
    backgroundColor: colors.bg,
    borderLeftWidth: 3,
    borderLeftColor: colors.accent,
  },
});
