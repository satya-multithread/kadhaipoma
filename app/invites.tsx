import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import React, { useState } from 'react';
import { ActivityIndicator, Alert, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { MatchAvatar } from '@/components/MatchCard';
import { Button, Card, EmptyState, SectionHeader, styles } from '@/components/ui';
import { colors, radius, space } from '@/constants/theme';
import { formatPorutham } from '@/services/horoscope';
import { timeAgo } from '@/services/notifications';
import { useT } from '@/state/language';
import { useShortlist } from '@/state/shortlist';
import { useMatchProfiles } from '@/state/useMatchProfiles';
import { useUnavailable } from '@/state/useUnavailable';
import { UnavailableRow } from '@/components/UnavailableRow';
import { NameWithBadge } from '@/components/VerifiedBadge';
import type { MatchProfile, SentInterest } from '@/types/domain';

/**
 * Every invite in one place (founder, 2026-12-06), in the order that needs attention:
 *   1. Received: families who'd like to talk, with Accept / Not now on each;
 *   2. Accepted: opens their profile, where the conversation is;
 *   3. Sent: still waiting for the other family.
 */
export default function InvitesScreen() {
  const router = useRouter();
  const t = useT();
  const { sent, received, waiting, decide } = useShortlist();
  const accepted = [
    ...received.filter((i) => i.status === 'accepted').map((i) => ({ i, other: i.fromProfileId })),
    ...sent.filter((i) => i.status === 'accepted').map((i) => ({ i, other: i.toProfileId })),
  ].sort((a, b) => (b.i.respondedAt ?? b.i.createdAt).localeCompare(a.i.respondedAt ?? a.i.createdAt));
  const pendingSent = sent.filter((i) => i.status === 'pending');
  const otherIds = [
    ...waiting.map((i) => i.fromProfileId),
    ...accepted.map((a) => a.other),
    ...pendingSent.map((i) => i.toProfileId),
  ];
  const profiles = useMatchProfiles(otherIds);
  // Families that paused or married since: "No longer available" in their place.
  const gone = useUnavailable(otherIds);
  const goneRow = (key: string, id: string) => (gone[id] ? <UnavailableRow key={key} name={gone[id]} /> : null);
  const open = (id: string) => router.push({ pathname: '/profile/[id]', params: { id } });

  if (!profiles) return <ActivityIndicator color={colors.primary} style={{ marginTop: space(10) }} />;
  const nothing = waiting.length + accepted.length + pendingSent.length === 0;

  return (
    <ScrollView contentContainerStyle={{ padding: space(4), gap: space(4), paddingBottom: space(10) }}>
      {nothing && (
        <EmptyState
          icon="mail-outline"
          title={t('No invites yet')}
          text={t('When a family would like to talk, their invite shows here. Tap Kadhaipoma? on a match to invite a family.')}
          action={{ title: t('See matches'), icon: 'people-outline', onPress: () => router.push('/matches') }}
        />
      )}

      {waiting.length > 0 && (
        <View style={{ gap: space(3) }}>
          <SectionHeader title={t('Would like to talk')} detail={String(waiting.length)} />
          {decide && !decide.allowed && (
            <Text style={[styles.muted, { fontSize: 14 }]}>{t(decide.reason)}</Text>
          )}
          {waiting.map((i) => {
            const m = profiles[i.fromProfileId];
            return m ? (
              <ReceivedCard key={i.id} invite={i} m={m} canAnswer={!!decide?.allowed} onOpen={() => open(m.id)} />
            ) : (
              goneRow(i.id, i.fromProfileId)
            );
          })}
        </View>
      )}

      {accepted.length > 0 && (
        <View style={{ gap: space(2) }}>
          <SectionHeader title={t('Talking')} detail={String(accepted.length)} />
          <View style={s.list}>
            {accepted.map(({ i, other }, idx) => {
              const m = profiles[other];
              return m ? (
                <Row
                  key={i.id}
                  m={m}
                  first={idx === 0}
                  detail={`${t('Accepted')} · ${t(timeAgo(i.respondedAt ?? i.createdAt))}`}
                  icon="chatbubbles-outline"
                  onPress={() => open(m.id)}
                />
              ) : (
                goneRow(i.id, other)
              );
            })}
          </View>
        </View>
      )}

      {pendingSent.length > 0 && (
        <View style={{ gap: space(2) }}>
          <SectionHeader title={t('Sent')} detail={t('waiting for a reply')} />
          <View style={s.list}>
            {pendingSent.map((i, idx) => {
              const m = profiles[i.toProfileId];
              return m ? (
                <Row
                  key={i.id}
                  m={m}
                  first={idx === 0}
                  detail={`${t('Invite sent')} · ${t(timeAgo(i.createdAt))}`}
                  icon="time-outline"
                  onPress={() => open(m.id)}
                />
              ) : (
                goneRow(i.id, i.toProfileId)
              );
            })}
          </View>
        </View>
      )}
    </ScrollView>
  );
}

interface ReceivedCardProps {
  invite: SentInterest;
  m: MatchProfile;
  canAnswer: boolean;
  onOpen: () => void;
}

/** A family who'd like to talk: who they are, why, their own words, and the answer buttons right there. */
function ReceivedCard({ invite, m, canAnswer, onOpen }: ReceivedCardProps) {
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

  return (
    <Card style={{ gap: space(3) }}>
      <Pressable
        onPress={onOpen}
        accessibilityRole="button"
        accessibilityLabel={t('Open {name}’s profile', { name: m.name })}
        style={{ flexDirection: 'row', alignItems: 'center', gap: space(3) }}
      >
        <MatchAvatar name={m.name} hasPhoto={m.hasPhoto} size={56} />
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
        <Text style={[styles.caption, { color: colors.muted }]}>{t(timeAgo(invite.createdAt))}</Text>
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

interface RowProps {
  m: MatchProfile;
  first: boolean;
  detail: string;
  icon: React.ComponentProps<typeof Ionicons>['name'];
  onPress: () => void;
}

function Row({ m, first, detail, icon, onPress }: RowProps) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      style={({ pressed }) => [s.row, !first && s.rowBorder, pressed && { opacity: 0.8 }]}
    >
      <MatchAvatar name={m.name} hasPhoto={m.hasPhoto} size={48} />
      <View style={{ flex: 1, gap: space(0.5) }}>
        <NameWithBadge verified={m.verified} style={[styles.body, { fontWeight: '700' }]} numberOfLines={1}>
          {m.name}
        </NameWithBadge>
        <Text style={[styles.caption, { color: colors.muted }]}>{detail}</Text>
      </View>
      <Ionicons name={icon} size={20} color={colors.primary} />
    </Pressable>
  );
}

const s = StyleSheet.create({
  words: {
    gap: space(1),
    padding: space(3),
    borderRadius: radius.sm,
    backgroundColor: colors.bg,
    borderLeftWidth: 3,
    borderLeftColor: colors.accent,
  },
  list: {
    backgroundColor: colors.surface,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    overflow: 'hidden',
  },
  row: { flexDirection: 'row', alignItems: 'center', gap: space(3), padding: space(3.5), minHeight: 72 },
  rowBorder: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.border },
});
