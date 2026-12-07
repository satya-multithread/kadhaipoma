import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { RasiStar } from './AstroIcon';
import React from 'react';
import { Image, Pressable, StyleSheet, Text, View } from 'react-native';
import { colors, fonts, gradientFor, radius, space } from '@/constants/theme';
import { formatPorutham } from '@/services/horoscope';
import { formatHeight } from '@/services/onboardingScript';
import { useFinishFirst } from '@/state/finishFirst';
import { useShortlist } from '@/state/shortlist';
import { useSession } from '@/state/session';
import { type SuggestTarget, usesAstrology } from '@/services/permissions';
import type { MatchProfile } from '@/types/domain';
import { HeartButton } from './HeartButton';
import { Card, type IconName, Pill } from './ui';
import { NameWithBadge } from './VerifiedBadge';
import { useT } from '@/state/language';

interface MatchAvatarProps {
  name: string;
  hasPhoto: boolean;
  size?: number;
  /** The photo, when this viewer may see it. */
  photoUri?: string;
}

/**
 * A profile's small photo. When the viewer may not see it yet (only after an accepted invite, by default), or there
 * is none, a warm gradient with a serif monogram stands in, with a lock when a photo exists but is hidden.
 */
export function MatchAvatar({ name, hasPhoto, size = 72, photoUri }: MatchAvatarProps) {
  const initial = name.trim().charAt(0).toUpperCase();
  if (photoUri) {
    return (
      <Image
        source={{ uri: photoUri }}
        style={[s.avatar, { width: size, height: size, borderRadius: size / 3.2 }]}
        accessibilityIgnoresInvertColors
      />
    );
  }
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

/**
 * The large portrait at the top of a match card: gradient, monogram, name over a soft shade, and the porutham
 * score at the top right in the same glass pill as the photo note (sparkle and score in gold). With no horoscope of their own yet, the viewer sees how to get one instead.
 */
function Portrait({ m, poruthamHint, astrology }: { m: MatchProfile; poruthamHint: boolean; astrology: boolean }) {
  const t = useT();
  // The main photo, when this viewer may see it; otherwise the monogram and the photo note.
  const main = m.photos[0];
  return (
    <LinearGradient colors={gradientFor(m.name)} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={s.portrait}>
      {main ? (
        <Image
          source={{ uri: main.uri }}
          style={StyleSheet.absoluteFill}
          resizeMode="cover"
          accessibilityIgnoresInvertColors
        />
      ) : (
        <Text style={s.monogram}>{m.name.trim().charAt(0).toUpperCase()}</Text>
      )}
      <View style={s.topRow}>
        {main ? (
          <View />
        ) : (
          <View style={s.glass}>
            <Ionicons name={m.hasPhoto ? 'lock-closed' : 'image-outline'} size={12} color="#fff" />
            <Text style={s.glassText} numberOfLines={1}>
              {t(m.hasPhoto ? 'Photo after acceptance' : 'No photo yet')}
            </Text>
          </View>
        )}
        {!astrology ? null : !m.sharesHoroscope ? (
          <View style={s.glass}>
            <Text style={s.glassText} numberOfLines={1}>
              {t('Horoscope not a priority')}
            </Text>
          </View>
        ) : m.horoscopeMatch != null ? (
          // Same glass pill as "Photo after acceptance"; only the sparkle and the score are gold.
          <View
            style={s.glass}
            accessible
            accessibilityLabel={t('Porutham {score}', { score: formatPorutham(m.horoscopeMatch) })}
          >
            <Ionicons name="sparkles" size={12} color={colors.gold} />
            <Text style={s.glassText} numberOfLines={1}>
              {t('Porutham')} <Text style={{ color: colors.gold }}>{formatPorutham(m.horoscopeMatch)}</Text>
            </Text>
          </View>
        ) : poruthamHint ? (
          <View style={s.glass}>
            <Ionicons name="sparkles-outline" size={12} color={colors.gold} />
            <Text style={s.glassText} numberOfLines={1}>
              {t('Add birth details to see porutham')}
            </Text>
          </View>
        ) : null}
      </View>
      <LinearGradient colors={['rgba(20,10,12,0)', 'rgba(20,10,12,0.7)']} style={s.shade}>
        <NameWithBadge verified={m.verified} style={s.name} numberOfLines={1}>
          {m.name}, {m.age}
        </NameWithBadge>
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
  /** In Favourites (the profile's shared shortlist). */
  shortlisted: boolean;
  interestSent: boolean;
  /** They invited us (reply on their profile) or the invite is accepted (talk on their profile). */
  invite?: 'received' | 'accepted' | null;
  /** The viewer has no horoscope yet, so no porutham: say how to get one. */
  poruthamHint?: boolean;
  /** The viewer's horoscope matching setting. Off: no porutham, rasi or star on the card at all. */
  astrology?: boolean;
  /** False when this user can't send interests for the profile (e.g. a guardian when the candidate is on the app). */
  canSend: boolean;
  /** When the viewer can't send invites (a parent while the bride/groom is on the app): who suggestions go to. */
  suggestTo?: SuggestTarget | null;
  /** Who suggested this match ("Amma", "Appa", a first name), shown on the card for everyone on the profile. */
  suggestedBy?: string;
  onSuggest?: () => Promise<void>;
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
  suggestTo = null,
  suggestedBy,
  onSuggest,
  poruthamHint = false,
  astrology = true,
  invite = null,
  onToggleShortlist,
  onSendInterest,
}: MatchCardProps) {
  const t = useT();
  const reasons = m.reasons.filter((r) => !r.endsWith('porutham')).slice(0, 3);
  const basics = [formatHeight(m.heightCm).split(' ')[0], m.community, m.motherTongue].filter(Boolean).join(' · ');
  return (
    <Card style={{ padding: 0, overflow: 'hidden' }}>
      <Pressable
        onPress={onPress}
        accessibilityRole="button"
        accessibilityLabel={t('Open {name}’s profile', { name: m.name })}
        style={({ pressed }) => ({ opacity: pressed ? 0.92 : 1 })}
      >
        <Portrait m={m} poruthamHint={astrology && poruthamHint} astrology={astrology} />
        <View style={{ padding: space(4), gap: space(2.5) }}>
          <View style={{ gap: space(1.5) }}>
            {basics ? <Fact icon="person-outline" text={basics} /> : null}
            {astrology && m.sharesHoroscope && (
              <RasiStar rasi={m.rasi} nakshatra={m.nakshatra} size={16} textStyle={s.signText} />
            )}
            {m.managedBy === 'family' && <Fact icon="people-outline" text={t('Profile run by the family')} />}
            {suggestedBy ? (
              <Fact
                icon="sparkles-outline"
                text={t('Suggested by {who}', { who: t(suggestedBy) })}
              />
            ) : null}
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
                <Pill key={r} text={t(r)} tone="green" icon="checkmark" />
              ))}
            </View>
          )}
        </View>
      </Pressable>
      <View style={s.actions}>
        {invite === 'accepted' || invite === 'received' ? (
          <Pressable
            onPress={onPress}
            accessibilityRole="button"
            style={({ pressed }) => [s.action, invite === 'accepted' ? s.send : s.reply, pressed && { opacity: 0.85 }]}
          >
            <Ionicons
              name={invite === 'accepted' ? 'chatbubbles' : 'mail-unread-outline'}
              size={16}
              color={invite === 'accepted' ? '#fff' : colors.accentInk}
            />
            <Text style={[s.actionText, { color: invite === 'accepted' ? '#fff' : colors.accentInk }]}>
              {t(invite === 'accepted' ? 'Talk' : 'They’d like to talk')}
            </Text>
          </Pressable>
        ) : interestSent ? (
          <View style={[s.action, s.sent]}>
            <Ionicons name="checkmark-circle" size={16} color={colors.success} />
            <Text style={[s.actionText, { color: colors.success }]}>{t('Invite sent')}</Text>
          </View>
        ) : canSend ? (
          <Pressable
            onPress={onSendInterest}
            accessibilityRole="button"
            accessibilityLabel={t('Invite {name}’s family to talk', { name: m.name })}
            style={({ pressed }) => [s.action, s.send, pressed && { opacity: 0.85 }]}
          >
            <Ionicons name="chatbubbles" size={16} color="#fff" />
            <Text style={[s.actionText, { color: '#fff' }]}>{t('Kadhaipoma?')}</Text>
          </Pressable>
        ) : suggestTo && suggestedBy ? (
          <View style={[s.action, s.sent]}>
            <Ionicons name="checkmark-circle" size={16} color={colors.success} />
            <Text style={[s.actionText, { color: colors.success }]}>
              {suggestTo.who === 'candidate'
                ? t('Suggested to {name}', { name: suggestTo.name })
                : t('Suggested to the family')}
            </Text>
          </View>
        ) : suggestTo && onSuggest ? (
          <Pressable
            onPress={onSuggest}
            accessibilityRole="button"
            style={({ pressed }) => [s.action, pressed && { opacity: 0.85 }]}
          >
            <Ionicons name="sparkles-outline" size={16} color={colors.primary} />
            <Text style={[s.actionText, { color: colors.primary }]}>
              {suggestTo.who === 'candidate'
                ? t('Suggest to {name}', { name: suggestTo.name })
                : t('Suggest to the family')}
            </Text>
          </Pressable>
        ) : (
          <View style={{ flex: 1 }} />
        )}
        <HeartButton saved={shortlisted} onToggle={onToggleShortlist} name={m.name} />
      </View>
      {suggestTo && !canSend && !interestSent && invite == null ? (
        <Text style={s.whoSends}>
          {suggestTo.who === 'candidate'
            ? t('Only {name} sends invites', { name: suggestTo.name })
            : t('The family sends invites')}
        </Text>
      ) : null}
    </Card>
  );
}

interface LiveMatchCardProps {
  match: MatchProfile;
  onPress: () => void;
  /** The viewer has no horoscope yet: show "Add birth details to see porutham" on the card. */
  poruthamHint?: boolean;
}

/** A match card wired to the shared shortlist and interests of the profile the user is acting for. */
export function LiveMatchCard({ match, onPress, poruthamHint }: LiveMatchCardProps) {
  const list = useShortlist();
  const finishFirst = useFinishFirst();
  const { activeProfile } = useSession();
  return (
    <MatchCard
      match={match}
      astrology={usesAstrology(activeProfile)}
      onPress={onPress}
      shortlisted={list.isShortlisted(match.id)}
      interestSent={list.hasSent(match.id)}
      invite={(() => {
        const st = list.inviteState(match.id);
        return st === 'accepted' || st === 'received' ? st : null;
      })()}
      canSend={list.decide?.allowed ?? false}
      suggestTo={list.suggestTo}
      suggestedBy={list.suggestedBy[match.id]}
      onSuggest={() => list.suggest(match.id)}
      poruthamHint={poruthamHint}
      onToggleShortlist={() => list.toggleShortlist(match.id)}
      onSendInterest={() => finishFirst.go(`/interest/${match.id}`)}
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
    // Two long pills (e.g. Tamil) wrap to a second line rather than being cut off.
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: space(2),
  },
  // The small pills on the portrait (photo note, porutham, horoscope not a priority): one style, one line each.
  glass: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space(1),
    backgroundColor: 'rgba(20,10,12,0.4)',
    paddingHorizontal: space(2),
    height: 28,
    borderRadius: radius.pill,
    maxWidth: '100%',
  },
  glassText: { color: '#fff', fontSize: 12, fontWeight: '600', flexShrink: 1 },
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
    alignItems: 'center',
    gap: space(3),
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
  send: { backgroundColor: colors.primary, borderColor: colors.primary },
  reply: { backgroundColor: colors.accentSoft, borderColor: colors.accent },
  sent: {
    backgroundColor: colors.successSoft,
    borderColor: colors.successSoft,
  },
  actionText: { fontSize: 14, fontWeight: '700', color: colors.text },
  whoSends: {
    fontSize: 13,
    color: colors.muted,
    textAlign: 'center',
    marginTop: -space(2),
    paddingBottom: space(3),
    paddingHorizontal: space(4),
  },
});
