import React, { useState } from 'react';
import { ActivityIndicator, Alert, Pressable, StyleSheet, Text, View } from 'react-native';
import { colors, space } from '@/constants/theme';
import { formatHeight } from '@/services/onboardingScript';
import { useRouter } from 'expo-router';
import { useShortlist } from '@/state/shortlist';
import type { MatchProfile } from '@/types/domain';
import { Card, Pill, styles } from './ui';

interface MatchAvatarProps {
  name: string;
  hasPhoto: boolean;
  size?: number;
}

/**
 * Stand-in for a profile photo. Photos stay blurred until an interest is accepted (CLAUDE.md), so the feed only
 * ever shows a blurred tile with a lock, or a plain initial when there's no photo.
 */
export function MatchAvatar({ name, hasPhoto, size = 72 }: MatchAvatarProps) {
  const initial = name.trim().charAt(0).toUpperCase();
  return (
    <View
      style={[
        s.avatar,
        { width: size, height: size, borderRadius: size / 4 },
        hasPhoto ? s.avatarBlurred : s.avatarEmpty,
      ]}
    >
      <Text style={[s.initial, { fontSize: size * 0.4 }, hasPhoto && { opacity: 0.35 }]}>{initial}</Text>
      {hasPhoto && <Text style={s.lock}>🔒</Text>}
    </View>
  );
}

interface MatchCardProps {
  match: MatchProfile;
  onPress: () => void;
  shortlisted: boolean;
  interestSent: boolean;
  /** False when this user can't send interests for the profile (e.g. a guardian when the candidate is on the app). */
  canSend: boolean;
  onToggleShortlist: () => Promise<void>;
  /** Opens the send-interest step (reason + weekly-limit check); never sends on one tap. */
  onSendInterest: () => void;
}

export function MatchCard({
  match: m,
  onPress,
  shortlisted,
  interestSent,
  canSend,
  onToggleShortlist,
  onSendInterest,
}: MatchCardProps) {
  const [busy, setBusy] = useState<'star' | null>(null);
  async function run(kind: 'star', fn: () => Promise<void>) {
    setBusy(kind);
    try {
      await fn();
    } catch (e) {
      Alert.alert('Couldn’t do that', e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(null);
    }
  }
  const reasons = m.reasons.filter((r) => !r.endsWith('porutham')).slice(0, 3);
  return (
    <Card style={{ gap: space(3) }}>
      <Pressable
        onPress={onPress}
        accessibilityRole="button"
        accessibilityLabel={`Open ${m.name}'s profile`}
        style={({ pressed }) => ({ gap: space(3), opacity: pressed ? 0.85 : 1 })}
      >
        <View style={{ flexDirection: 'row', gap: space(3) }}>
          <MatchAvatar name={m.name} hasPhoto={m.hasPhoto} />
          <View style={{ flex: 1, gap: space(1) }}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', gap: space(2) }}>
              <Text style={[styles.h2, { flexShrink: 1 }]} numberOfLines={1}>
                {m.name}, {m.age}
              </Text>
              {m.horoscopeMatch != null && <Pill text={`${m.horoscopeMatch}/10 porutham`} tone="gold" />}
            </View>
            <Text style={styles.muted} numberOfLines={1}>
              {m.profession} · {m.city}
            </Text>
            <Text style={styles.muted} numberOfLines={1}>
              {[formatHeight(m.heightCm).split(' ')[0], m.community, m.motherTongue].filter(Boolean).join(' · ')}
            </Text>
            <Text style={[styles.muted, { fontSize: 13 }]} numberOfLines={1}>
              🪔 {m.rasi} rasi · {m.nakshatra}
            </Text>
          </View>
        </View>
        {reasons.length > 0 && (
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space(1.5) }}>
            {reasons.map((r) => (
              <Pill key={r} text={r} tone="green" />
            ))}
            {m.managedBy === 'family' && <Pill text="Managed by family" />}
          </View>
        )}
      </Pressable>
      <View style={s.actions}>
        <Pressable
          onPress={() => run('star', onToggleShortlist)}
          accessibilityRole="button"
          accessibilityLabel={shortlisted ? `Remove ${m.name} from shortlist` : `Shortlist ${m.name}`}
          style={[s.action, shortlisted && s.actionOn]}
        >
          {busy === 'star' ? (
            <ActivityIndicator size="small" color={colors.accent} />
          ) : (
            <Text style={[s.actionText, shortlisted && { color: '#8A6416' }]}>
              {shortlisted ? '★ Shortlisted' : '☆ Shortlist'}
            </Text>
          )}
        </Pressable>
        {interestSent ? (
          <View style={[s.action, s.sent]}>
            <Text style={[s.actionText, { color: colors.success }]}>✓ Interest sent</Text>
          </View>
        ) : canSend ? (
          <Pressable
            onPress={onSendInterest}
            accessibilityRole="button"
            accessibilityLabel={`Send interest to ${m.name}`}
            style={[s.action, s.send]}
          >
            <Text style={[s.actionText, { color: '#fff' }]}>💌 Send interest</Text>
          </Pressable>
        ) : null}
      </View>
    </Card>
  );
}

interface LiveMatchCardProps {
  match: MatchProfile;
  onPress: () => void;
}

/** A match card wired to the shared shortlist and interests of the profile the user is acting for. */
export function LiveMatchCard({ match, onPress }: LiveMatchCardProps) {
  const list = useShortlist();
  const router = useRouter();
  return (
    <MatchCard
      match={match}
      onPress={onPress}
      shortlisted={list.isShortlisted(match.id)}
      interestSent={list.hasSent(match.id)}
      canSend={list.decide?.allowed ?? false}
      onToggleShortlist={() => list.toggleShortlist(match.id)}
      onSendInterest={() => router.push({ pathname: '/interest/[profileId]', params: { profileId: match.id } })}
    />
  );
}

const s = StyleSheet.create({
  avatar: { alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
  avatarBlurred: { backgroundColor: '#E9D3C6' },
  avatarEmpty: { backgroundColor: '#F3ECE6', borderWidth: 1, borderColor: colors.border },
  initial: { fontWeight: '800', color: colors.primaryDark },
  lock: { position: 'absolute', bottom: 4, right: 6, fontSize: 14 },
  actions: {
    flexDirection: 'row',
    gap: space(2),
    borderTopWidth: 1,
    borderTopColor: colors.border,
    paddingTop: space(3),
  },
  action: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: space(2.5),
    borderRadius: 999,
    borderWidth: 1,
    borderColor: colors.border,
  },
  actionOn: { backgroundColor: '#FBF0D9', borderColor: colors.accent },
  send: { backgroundColor: colors.primary, borderColor: colors.primary },
  sent: { backgroundColor: '#E4F2E5', borderColor: '#E4F2E5' },
  actionText: { fontSize: 14, fontWeight: '700', color: colors.text },
});
