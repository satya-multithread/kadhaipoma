import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { LinearGradient } from 'expo-linear-gradient';
import React from 'react';
import { Image, Pressable, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { colors, fonts, gradientFor, placeholderInk, radius, space } from '@/constants/theme';
import { formatPorutham } from '@/services/horoscope';
import { formatHeight } from '@/services/onboardingScript';
import { useFinishFirst } from '@/state/finishFirst';
import { useShortlist } from '@/state/shortlist';
import { useSession } from '@/state/session';
import { type SuggestTarget, usesAstrology } from '@/services/permissions';
import type { MatchProfile, MatchReason } from '@/types/domain';
import { HeartButton } from './HeartButton';
import { Card, type IconName, Pill } from './ui';
import { NameWithBadge } from './VerifiedBadge';
import { type Translate, useT } from '@/state/language';

interface MatchAvatarProps {
  name: string;
  hasPhoto: boolean;
  size?: number;
  /** The photo, when this viewer may see it. */
  photoUri?: string;
}

/**
 * A profile's small photo. When the viewer may not see it yet (only after an accepted invite, by default), or there
 * is none, a pale warm tint with a soft serif monogram stands in, with a grey lock when a photo exists but is hidden.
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
          <Ionicons name="lock-closed" size={Math.max(10, size * 0.14)} color={colors.muted} />
        </View>
      )}
    </LinearGradient>
  );
}

/** Days a profile counts as "Newly joined" on its card. */
const NEW_DAYS = 14;

function isNew(joinedAt?: string): boolean {
  return !!joinedAt && Date.now() - new Date(joinedAt).getTime() < NEW_DAYS * 86_400_000;
}

interface CardPhotoProps {
  m: MatchProfile;
  /** Opens the profile. The heart and "View horoscope" sit beside this, not inside it (no button in a button). */
  onPress: () => void;
  shortlisted: boolean;
  onToggleShortlist: () => Promise<void>;
  /** Shown only when both families follow astrology: opens the horoscope part of their profile. */
  onViewHoroscope?: () => void;
  /** The viewer follows astrology: the porutham (or "Horoscope not a priority") sits on the photo, bottom left. */
  astrology: boolean;
}

/**
 * The big photo at the top of a match card (founder, 2026-12-07: "like the Newly joined profile"): the full card
 * width, square, cropped to fill and never squeezed. On it: "Newly joined" (top left), the heart (top right) and
 * "View horoscope" (bottom right). When the viewer may not see the photo yet, or there is none, a shorter band
 * with the initial and "Photo after acceptance".
 */
function CardPhoto({ m, onPress, shortlisted, onToggleShortlist, onViewHoroscope, astrology }: CardPhotoProps) {
  const t = useT();
  // On narrow phones the porutham and "View horoscope" can't both fit in words: the planet alone stands for it.
  const { width } = useWindowDimensions();
  const compactHoro = width < 360 && astrology && m.sharesHoroscope && m.horoscopeMatch != null;
  const main = m.photos[0];
  const note = main ? null : t(m.hasPhoto ? 'Photo after acceptance' : 'No photo yet');
  const overlays = (
    <>
      {isNew(m.joinedAt) && (
        <View style={[s.chip, s.chipTopLeft]}>
          <Text style={s.chipText}>{t('Newly joined')}</Text>
        </View>
      )}
      <View style={s.heartSpot}>
        <HeartButton saved={shortlisted} onToggle={onToggleShortlist} name={m.name} size={40} />
      </View>
      <PhotoPorutham m={m} astrology={astrology} />
      {onViewHoroscope && (
        <Pressable
          onPress={onViewHoroscope}
          accessibilityRole="button"
          accessibilityLabel={t('View {name}’s horoscope', { name: m.name.split(' ')[0] })}
          hitSlop={6}
          style={({ pressed }) => [s.chip, s.chipBottomRight, s.horoChip, pressed && { opacity: 0.85 }]}
        >
          <Ionicons name="planet-outline" size={compactHoro ? 18 : 15} color={colors.primary} />
          {!compactHoro && <Text style={[s.chipText, { color: colors.primary }]}>{t('View horoscope')}</Text>}
        </Pressable>
      )}
    </>
  );
  if (main) {
    return (
      <View style={s.photo}>
        <Pressable onPress={onPress} style={StyleSheet.absoluteFill} accessibilityLabel={t('Photo of {name}', { name: m.name })}>
          <Image
            source={{ uri: main.uri }}
            style={StyleSheet.absoluteFill}
            resizeMode="cover"
            accessibilityIgnoresInvertColors
          />
        </Pressable>
        {overlays}
      </View>
    );
  }
  return (
    <LinearGradient colors={gradientFor(m.name)} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={s.band}>
      {/* The initial and the grey note sit above the bottom edge, so they never meet "View horoscope". */}
      <Pressable onPress={onPress} style={[StyleSheet.absoluteFill, s.bandPress]} accessibilityLabel={note ?? undefined}>
        <Text style={s.bandInitial}>{m.name.trim().charAt(0).toUpperCase()}</Text>
        <View style={s.bandNote}>
          {m.hasPhoto && <Ionicons name="lock-closed" size={12} color={colors.muted} />}
          <Text style={s.bandNoteText}>{note}</Text>
        </View>
      </Pressable>
      {overlays}
    </LinearGradient>
  );
}

/**
 * The porutham on the photo, bottom left (founder, 2026-12-07: "all 4 corners of the photo for some intel"), or
 * "Horoscope not a priority". Nothing when the viewer doesn't follow astrology or there's no score yet.
 */
function PhotoPorutham({ m, astrology }: { m: MatchProfile; astrology: boolean }) {
  const t = useT();
  if (!astrology) return null;
  if (!m.sharesHoroscope) {
    return (
      <View style={[s.chip, s.chipBottomLeft]}>
        <Text style={s.chipText}>{t('Horoscope not a priority')}</Text>
      </View>
    );
  }
  if (m.horoscopeMatch == null) return null;
  return (
    <View
      style={[s.chip, s.chipBottomLeft]}
      accessible
      accessibilityLabel={t('Porutham {score}', { score: formatPorutham(m.horoscopeMatch) })}
    >
      <Ionicons name="sparkles" size={13} color={colors.accentInk} />
      <Text style={[s.chipText, { color: colors.accentInk }]}>
        {t('Porutham')} {formatPorutham(m.horoscopeMatch)}
      </Text>
    </View>
  );
}

/**
 * Under the facts, only when the viewer follows astrology but has no horoscope yet: how to see porutham.
 */
function HoroscopePill({ m, poruthamHint, astrology }: { m: MatchProfile; poruthamHint: boolean; astrology: boolean }) {
  const t = useT();
  if (!astrology || !m.sharesHoroscope || m.horoscopeMatch != null || !poruthamHint) return null;
  return (
    <View style={s.quiet}>
      <Ionicons name="sparkles-outline" size={12} color={colors.gold} />
      <Text style={s.quietText}>{t('Add birth details to see porutham')}</Text>
    </View>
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
  /** "Don't show": hides the profile for this person only. */
  onHide?: () => void;
  /** Opens their profile at the horoscope part. */
  onViewHoroscope?: () => void;
}

/** A "why this match" chip in the reader's language (languages are translated too; places stay as written). */
export function reasonText(r: MatchReason, t: Translate): string {
  const params = r.params && Object.fromEntries(Object.entries(r.params).map(([k, v]) => [k, k === 'city' ? v : t(v)]));
  return t(r.text, params);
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
  onHide,
  onViewHoroscope,
}: MatchCardProps) {
  const t = useT();
  // Very narrow phones: the main button drops its icon so "Kadhaipoma?" fits beside "Don't show".
  const narrow = useWindowDimensions().width < 360;
  const reasons = m.reasons.filter((r) => r.kind !== 'porutham').slice(0, 2);
  const facts = [formatHeight(m.heightCm).split(' ')[0], m.community, m.education, m.profession, m.city]
    .filter(Boolean)
    .join(' · ');
  // Not offered once both families said yes: they're talking.
  const hide = invite === 'accepted' ? undefined : onHide;

  let main: React.ReactNode;
  if (invite === 'accepted' || invite === 'received') {
    main = (
      <Pressable
        onPress={onPress}
        accessibilityRole="button"
        accessibilityLabel={invite === 'received' ? t('They’d like to talk') : undefined}
        style={({ pressed }) => [s.action, invite === 'accepted' ? s.send : s.reply, pressed && { opacity: 0.85 }]}
      >
        <Ionicons
          name={invite === 'accepted' ? 'chatbubbles' : 'mail-unread-outline'}
          size={16}
          color={invite === 'accepted' ? '#fff' : colors.primary}
        />
        <Text style={[s.actionText, { color: invite === 'accepted' ? '#fff' : colors.primary }]} numberOfLines={1}>
          {t(invite === 'accepted' ? 'Talk' : 'Reply')}
        </Text>
      </Pressable>
    );
  } else if (interestSent) {
    main = (
      <View style={[s.action, s.sent]}>
        <Ionicons name="checkmark-circle" size={16} color={colors.success} />
        <Text style={[s.actionText, { color: colors.success }]}>{t('Invite sent')}</Text>
      </View>
    );
  } else if (canSend) {
    main = (
      <Pressable
        onPress={onSendInterest}
        accessibilityRole="button"
        accessibilityLabel={t('Invite {name}’s family to talk', { name: m.name })}
        style={({ pressed }) => [s.action, s.send, pressed && { opacity: 0.85 }]}
      >
        {!narrow && <Ionicons name="chatbubbles" size={16} color="#fff" />}
        <Text style={[s.actionText, { color: '#fff' }]} numberOfLines={1}>
          {t('Kadhaipoma?')}
        </Text>
      </Pressable>
    );
  } else if (suggestTo && suggestedBy) {
    main = (
      <View style={[s.action, s.sent]}>
        <Ionicons name="checkmark-circle" size={16} color={colors.success} />
        {/* Short, to fit beside "Don't show"; the line under the buttons says who sends invites. */}
        <Text
          style={[s.actionText, { color: colors.success }]}
          numberOfLines={1}
          accessibilityLabel={
            suggestTo.who === 'candidate'
              ? t('Suggested to {name}', { name: suggestTo.name })
              : t('Suggested to the family')
          }
        >
          {t('Suggested')}
        </Text>
      </View>
    );
  } else if (suggestTo && onSuggest) {
    main = (
      <Pressable
        onPress={onSuggest}
        accessibilityRole="button"
        accessibilityLabel={
          suggestTo.who === 'candidate' ? t('Suggest to {name}', { name: suggestTo.name }) : t('Suggest to the family')
        }
        style={({ pressed }) => [s.action, s.send, pressed && { opacity: 0.85 }]}
      >
        <Ionicons name="sparkles-outline" size={16} color="#fff" />
        <Text style={[s.actionText, { color: '#fff' }]} numberOfLines={1}>
          {t('Suggest')}
        </Text>
      </Pressable>
    );
  }

  return (
    <Card style={{ padding: 0, overflow: 'hidden' }}>
      <CardPhoto
        m={m}
        onPress={onPress}
        shortlisted={shortlisted}
        onToggleShortlist={onToggleShortlist}
        onViewHoroscope={astrology && m.sharesHoroscope ? onViewHoroscope : undefined}
        astrology={astrology}
      />
      <Pressable
        onPress={onPress}
        accessibilityRole="button"
        accessibilityLabel={t('Open {name}’s profile', { name: m.name })}
        style={({ pressed }) => ({ opacity: pressed ? 0.94 : 1 })}
      >
        <View style={s.info}>
          <NameWithBadge verified={m.verified} style={s.name} numberOfLines={1}>
            {m.name}, {m.age}
          </NameWithBadge>
          {facts ? (
            <Text style={s.facts} numberOfLines={2}>
              {facts}
            </Text>
          ) : null}
          {m.managedBy === 'family' && <Text style={s.small}>{t('Profile run by the family')}</Text>}
          {suggestedBy ? <Fact icon="sparkles-outline" text={t('Suggested by {who}', { who: t(suggestedBy) })} /> : null}
          {((astrology && poruthamHint && m.sharesHoroscope && m.horoscopeMatch == null) || reasons.length > 0) && (
            <View style={s.reasons}>
              <HoroscopePill m={m} poruthamHint={poruthamHint} astrology={astrology} />
              {reasons.map((r) => (
                <Pill key={r.kind} text={reasonText(r, t)} tone="green" icon="checkmark" />
              ))}
            </View>
          )}
        </View>
      </Pressable>
      {(hide || main) && (
        <View style={s.actions}>
          {hide && (
            <Pressable
              onPress={hide}
              accessibilityRole="button"
              accessibilityLabel={t('Don’t show {name} again', { name: m.name.split(' ')[0] })}
              style={({ pressed }) => [s.action, pressed && { opacity: 0.85 }]}
            >
              <Ionicons name="close" size={18} color={colors.text} />
              <Text style={s.actionText}>{t('Don’t show')}</Text>
            </Pressable>
          )}
          {main}
        </View>
      )}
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
  const router = useRouter();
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
      onHide={() => list.hide(match.id, match.name.split(' ')[0])}
      onViewHoroscope={() => router.push({ pathname: '/profile/[id]', params: { id: match.id, section: 'horoscope' } })}
    />
  );
}

const s = StyleSheet.create({
  avatar: {
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  initial: { fontFamily: fonts.brand, color: placeholderInk },
  lockDot: {
    position: 'absolute',
    bottom: 4,
    right: 4,
    backgroundColor: '#fff',
    borderRadius: 999,
    padding: 3,
  },
  photo: { width: '100%', aspectRatio: 1, backgroundColor: colors.border },
  band: { width: '100%', height: 200, alignItems: 'center', justifyContent: 'center' },
  bandPress: { alignItems: 'center', justifyContent: 'center', paddingBottom: space(10) },
  bandInitial: { fontFamily: fonts.brand, fontSize: 72, color: placeholderInk },
  bandNote: { flexDirection: 'row', alignItems: 'center', gap: space(1), marginTop: -space(1) },
  bandNoteText: { color: colors.muted, fontSize: 13, fontFamily: fonts.medium },
  chip: {
    position: 'absolute',
    flexDirection: 'row',
    alignItems: 'center',
    gap: space(1),
    paddingHorizontal: space(2.5),
    paddingVertical: 6,
    borderRadius: radius.pill,
    backgroundColor: 'rgba(255,255,255,0.94)',
  },
  chipTopLeft: { top: space(3), left: space(3) },
  chipBottomRight: { bottom: space(3), right: space(3) },
  chipBottomLeft: { bottom: space(3), left: space(3), minHeight: 34 },
  horoChip: { minHeight: 34, paddingHorizontal: space(3) },
  chipText: { fontSize: 12, fontFamily: fonts.semibold, color: colors.text },
  heartSpot: { position: 'absolute', top: space(2.5), right: space(2.5) },
  info: { gap: space(1.5), padding: space(4), paddingBottom: space(3) },
  name: { fontFamily: fonts.semibold, fontSize: 16, lineHeight: 21, color: colors.text },
  facts: { color: colors.muted, fontSize: 14, lineHeight: 19 },
  small: { color: colors.muted, fontSize: 13 },
  quiet: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space(1),
    backgroundColor: colors.accentSoft,
    paddingHorizontal: space(2),
    paddingVertical: 3,
    borderRadius: radius.pill,
    maxWidth: '100%',
  },
  quietText: { color: colors.accentInk, fontSize: 12, flexShrink: 1 },
  reasons: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: space(1.5), marginTop: 2 },
  fact: { flexDirection: 'row', alignItems: 'center', gap: space(2) },
  factText: { flex: 1, fontSize: 14, color: colors.text },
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
    minHeight: 48,
    borderRadius: radius.sm,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
  },
  send: { backgroundColor: colors.primary, borderColor: colors.primary },
  reply: { backgroundColor: colors.primaryTint, borderColor: colors.primary },
  sent: {
    backgroundColor: colors.successSoft,
    borderColor: colors.successSoft,
  },
  actionText: { fontSize: 14, fontFamily: fonts.semibold, color: colors.text },
  whoSends: {
    fontSize: 13,
    color: colors.muted,
    textAlign: 'center',
    marginTop: -space(2),
    paddingBottom: space(3),
    paddingHorizontal: space(4),
  },
});
