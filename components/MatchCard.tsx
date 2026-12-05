import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { RasiStar } from './AstroIcon';
import React, { useState } from 'react';
import { ActivityIndicator, Alert, Pressable, StyleSheet, Text, View } from 'react-native';
import { colors, fonts, gradientFor, radius, space } from '@/constants/theme';
import { formatHeight } from '@/services/onboardingScript';
import { useRouter } from 'expo-router';
import { useShortlist } from '@/state/shortlist';
import type { MatchProfile } from '@/types/domain';
import { Card, type IconName, Pill } from './ui';

interface MatchAvatarProps {
  name: string;
  hasPhoto: boolean;
  size?: number;
}

/**
 * Stand-in for a profile photo. Photos stay blurred until an interest is accepted (CLAUDE.md), so the app only
 * ever shows a warm gradient with a serif monogram, plus a lock when a photo exists but is still hidden.
 */
export function MatchAvatar({ name, hasPhoto, size = 72 }: MatchAvatarProps) {
  const initial = name.trim().charAt(0).toUpperCase();
  return (
    <LinearGradient
      colors={gradientFor(name)}
      start={{ x: 0, y: 0 }}
      end={{ x: 1, y: 1 }}
      style={[s.avatar, { width: size, height: size, borderRadius: size / 3.2 }]}
    >
      <Text style={[s.initial, { fontSize: size * 0.42 }]}>{initial}</Text>
      {hasPhoto && (
        <View style={s.lockDot}>
          <Ionicons name="lock-closed" size={Math.max(10, size * 0.14)} color={colors.primary} />
        </View>
      )}
    </LinearGradient>
  );
}

/** The large portrait at the top of a match card: gradient, monogram, name over a soft shade. */
function Portrait({ m }: { m: MatchProfile }) {
  return (
    <LinearGradient colors={gradientFor(m.name)} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={s.portrait}>
      <Text style={s.monogram}>{m.name.trim().charAt(0).toUpperCase()}</Text>
      <View style={s.topRow}>
        <View style={s.glass}>
          <Ionicons name={m.hasPhoto ? 'lock-closed' : 'image-outline'} size={12} color="#fff" />
          <Text style={s.glassText}>{m.hasPhoto ? 'Photo after interest is accepted' : 'No photo yet'}</Text>
        </View>
        {m.horoscopeMatch != null && (
          <View style={s.porutham}>
            <Ionicons name="sparkles" size={12} color={colors.accentInk} />
            <Text style={s.poruthamText}>{m.horoscopeMatch}/10</Text>
          </View>
        )}
      </View>
      <LinearGradient colors={['rgba(20,10,12,0)', 'rgba(20,10,12,0.7)']} style={s.shade}>
        <Text style={s.name} numberOfLines={1}>
          {m.name}, {m.age}
        </Text>
        <Text style={s.sub} numberOfLines={1}>
          {m.profession} · {m.city}
        </Text>
      </LinearGradient>
    </LinearGradient>
  );
}

function Fact({ icon, text }: { icon: IconName; text: string }) {
  return (
    <View style={s.fact}>
      <Ionicons name={icon} size={15} color={colors.muted} />
      <Text style={s.factText} numberOfLines={1}>
        {text}
      </Text>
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
  const basics = [formatHeight(m.heightCm).split(' ')[0], m.community, m.motherTongue].filter(Boolean).join(' · ');
  return (
    <Card style={{ padding: 0, overflow: 'hidden' }}>
      <Pressable
        onPress={onPress}
        accessibilityRole="button"
        accessibilityLabel={`Open ${m.name}'s profile`}
        style={({ pressed }) => ({ opacity: pressed ? 0.92 : 1 })}
      >
        <Portrait m={m} />
        <View style={{ padding: space(4), gap: space(2.5) }}>
          <View style={{ gap: space(1.5) }}>
            {basics ? <Fact icon="person-outline" text={basics} /> : null}
            <RasiStar rasi={m.rasi} nakshatra={m.nakshatra} size={16} textStyle={s.signText} />
            {m.managedBy === 'family' && <Fact icon="people-outline" text="Profile run by the family" />}
          </View>
          {reasons.length > 0 && (
            <View
              style={{
                flexDirection: 'row',
                flexWrap: 'wrap',
                gap: space(1.5),
              }}
            >
              {reasons.map((r) => (
                <Pill key={r} text={r} tone="green" icon="checkmark" />
              ))}
            </View>
          )}
        </View>
      </Pressable>
      <View style={s.actions}>
        <Pressable
          onPress={() => run('star', onToggleShortlist)}
          accessibilityRole="button"
          accessibilityLabel={shortlisted ? `Remove ${m.name} from shortlist` : `Shortlist ${m.name}`}
          style={({ pressed }) => [s.action, shortlisted && s.actionOn, pressed && { opacity: 0.8 }]}
        >
          {busy === 'star' ? (
            <ActivityIndicator size="small" color={colors.accent} />
          ) : (
            <>
              <Ionicons
                name={shortlisted ? 'star' : 'star-outline'}
                size={16}
                color={shortlisted ? colors.accent : colors.text}
              />
              <Text style={[s.actionText, shortlisted && { color: colors.accentInk }]}>
                {shortlisted ? 'Shortlisted' : 'Shortlist'}
              </Text>
            </>
          )}
        </Pressable>
        {interestSent ? (
          <View style={[s.action, s.sent]}>
            <Ionicons name="checkmark-circle" size={16} color={colors.success} />
            <Text style={[s.actionText, { color: colors.success }]}>Interest sent</Text>
          </View>
        ) : canSend ? (
          <Pressable
            onPress={onSendInterest}
            accessibilityRole="button"
            accessibilityLabel={`Send interest to ${m.name}`}
            style={({ pressed }) => [s.action, s.send, pressed && { opacity: 0.85 }]}
          >
            <Ionicons name="heart" size={16} color="#fff" />
            <Text style={[s.actionText, { color: '#fff' }]}>Send interest</Text>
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
      onSendInterest={() =>
        router.push({
          pathname: '/interest/[profileId]',
          params: { profileId: match.id },
        })
      }
    />
  );
}

const s = StyleSheet.create({
  avatar: {
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  initial: { fontFamily: fonts.displayBold, color: colors.gold },
  lockDot: {
    position: 'absolute',
    bottom: 4,
    right: 4,
    backgroundColor: '#fff',
    borderRadius: 999,
    padding: 3,
  },
  portrait: { height: 196, justifyContent: 'flex-end' },
  monogram: {
    position: 'absolute',
    alignSelf: 'center',
    top: 28,
    fontFamily: fonts.displayBold,
    fontSize: 120,
    color: 'rgba(227,194,122,0.35)',
  },
  topRow: {
    position: 'absolute',
    top: space(3),
    left: space(3),
    right: space(3),
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: space(2),
  },
  glass: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space(1.5),
    backgroundColor: 'rgba(20,10,12,0.4)',
    paddingHorizontal: space(2.5),
    paddingVertical: space(1.25),
    borderRadius: radius.pill,
    flexShrink: 1,
  },
  glassText: { color: '#fff', fontSize: 11, fontWeight: '600' },
  porutham: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space(1),
    backgroundColor: colors.accentSoft,
    paddingHorizontal: space(2.5),
    paddingVertical: space(1.25),
    borderRadius: radius.pill,
  },
  poruthamText: { color: colors.accentInk, fontSize: 12, fontWeight: '800' },
  shade: {
    paddingHorizontal: space(4),
    paddingTop: space(8),
    paddingBottom: space(3.5),
  },
  name: {
    fontFamily: fonts.display,
    fontSize: 24,
    lineHeight: 30,
    color: '#fff',
  },
  sub: { color: 'rgba(255,255,255,0.9)', fontSize: 14, marginTop: 2 },
  fact: { flexDirection: 'row', alignItems: 'center', gap: space(2) },
  factText: { flex: 1, fontSize: 14, color: colors.text },
  signText: { fontSize: 14, color: colors.text },
  actions: {
    flexDirection: 'row',
    gap: space(2),
    paddingHorizontal: space(4),
    paddingBottom: space(4),
  },
  action: {
    flex: 1,
    flexDirection: 'row',
    gap: space(1.5),
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: 46,
    borderRadius: radius.pill,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
  },
  actionOn: { backgroundColor: colors.accentSoft, borderColor: colors.accent },
  send: { backgroundColor: colors.primary, borderColor: colors.primary },
  sent: {
    backgroundColor: colors.successSoft,
    borderColor: colors.successSoft,
  },
  actionText: { fontSize: 14, fontWeight: '700', color: colors.text },
});
