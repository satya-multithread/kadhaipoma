import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { colors, space } from '@/constants/theme';
import { formatHeight } from '@/services/onboardingScript';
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
}

export function MatchCard({ match: m, onPress }: MatchCardProps) {
  const reasons = m.reasons.filter((r) => !r.endsWith('porutham')).slice(0, 3);
  return (
    <Pressable onPress={onPress} accessibilityRole="button" accessibilityLabel={`Open ${m.name}'s profile`}>
      {({ pressed }) => (
        <Card style={{ gap: space(3), opacity: pressed ? 0.85 : 1 }}>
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
        </Card>
      )}
    </Pressable>
  );
}

const s = StyleSheet.create({
  avatar: { alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
  avatarBlurred: { backgroundColor: '#E9D3C6' },
  avatarEmpty: { backgroundColor: '#F3ECE6', borderWidth: 1, borderColor: colors.border },
  initial: { fontWeight: '800', color: colors.primaryDark },
  lock: { position: 'absolute', bottom: 4, right: 6, fontSize: 14 },
});
