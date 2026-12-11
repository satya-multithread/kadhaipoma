import { Ionicons } from '@expo/vector-icons';
import { type Href, useRouter } from 'expo-router';
import React, { useEffect, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { MatchAvatar } from '@/components/MatchCard';
import { comingSoon } from '@/components/SideMenu';
import { TabScreen } from '@/components/TabScreen';
import { NameWithBadge } from '@/components/VerifiedBadge';
import { Button, type IconName, ScreenHeader, styles as ui } from '@/components/ui';
import { colors, fonts, radius, space } from '@/constants/theme';
import { profileCompleteness } from '@/services/completeness';
import { upcomingWeddings } from '@/services/discovery';
import { canEditProfile } from '@/services/permissions';
import { getFamilyLinks, hasFullDetails } from '@/services/profiles';
import type { FamilyLink } from '@/types/domain';
import { useFinishFirst } from '@/state/finishFirst';
import { useT } from '@/state/language';
import { useSession } from '@/state/session';
import { useStore } from '@/state/store';

/**
 * Home (founder, 2026-12-11, from the study app's home): the profile's status at a glance (photo, completeness,
 * verification, visibility, edit pencil), the current plan with Upgrade, and Kalyana Virunthu shortcuts at the
 * bottom (scan an invitation, upcoming and past weddings). The full profile is a tap away (app/(tabs)/profile.tsx).
 */
export default function HomeScreen() {
  const router = useRouter();
  const t = useT();
  const { session, activeProfile: p } = useSession();
  const { state } = useStore();
  const finishFirst = useFinishFirst();
  const [family, setFamily] = useState<FamilyLink[] | null>(null);

  useEffect(() => {
    if (p) getFamilyLinks(p.id).then(setFamily);
  }, [p]);

  if (!p || !session) return <TabScreen header={<ScreenHeader title={t('Home')} />}>{null}</TabScreen>;

  // Friends and well-wishers view only (services/permissions.ts).
  const canChange = family ? canEditProfile(session.userId, { profile: p, links: family }) : false;
  const done = profileCompleteness(p).percent;
  const hasPhoto = (p.photos?.length ?? 0) > 0;
  const upcoming = upcomingWeddings(state.events);
  const today = new Date().toISOString().slice(0, 10);
  const past = state.events.filter((e) => e.date < today);
  const edit = () => router.push((hasFullDetails(p) ? '/edit-profile' : '/finish-profile') as Href);

  return (
    <TabScreen header={<ScreenHeader title={t('Home')} />}>
      {/* Profile status */}
      <View style={s.card}>
        <View style={{ flexDirection: 'row', gap: space(4), alignItems: 'center' }}>
          <Pressable onPress={() => router.push(hasPhoto ? '/profile' : '/photos')} accessibilityRole="button" accessibilityLabel={hasPhoto ? t('My profile') : t('Add a photo')}>
            <MatchAvatar name={p.fullName} hasPhoto={false} size={76} photoUri={p.photos?.[0]?.thumbUri} />
            {!hasPhoto ? (
              <View style={s.plus}>
                <Ionicons name="add" size={16} color="#fff" />
              </View>
            ) : null}
          </Pressable>
          <View style={{ flex: 1, gap: space(1) }}>
            <NameWithBadge verified={!!p.verifiedAt} style={s.name} numberOfLines={2}>
              {p.fullName}
            </NameWithBadge>
            <Text style={[ui.muted, { fontSize: 14 }]}>{t(p.gender === 'female' ? 'Bride' : 'Groom')} · {t('Free plan')}</Text>
            {/* Your profile as other families see it (app/profile/[id].tsx, preview). */}
            <Pressable onPress={() => router.push({ pathname: '/profile/[id]', params: { id: p.id, preview: '1' } })} accessibilityRole="link" hitSlop={6}>
              <Text style={s.link}>{t('View my profile')}</Text>
            </Pressable>
          </View>
          {canChange ? (
            <Pressable onPress={edit} accessibilityRole="button" accessibilityLabel={t('Edit profile')} hitSlop={6} style={({ pressed }) => [s.pencil, pressed && { opacity: 0.7 }]}>
              <Ionicons name="pencil" size={18} color={colors.primary} />
            </Pressable>
          ) : null}
        </View>

        <View style={s.rows}>
          <StatusRow
            icon="pie-chart-outline"
            label={t('Profile')}
            value={t('{n}% complete', { n: done })}
            tone={done >= 80 ? 'good' : 'todo'}
            bar={done}
            onPress={() => router.push('/profile')}
          />
          <StatusRow
            icon="shield-checkmark-outline"
            label={t('Verification')}
            value={p.verifiedAt ? t('Verified') : t('Not verified yet')}
            tone={p.verifiedAt ? 'good' : 'todo'}
            onPress={() => comingSoon(t)}
          />
          <StatusRow
            icon="eye-outline"
            label={t('Visible to families')}
            value={p.status === 'active' ? t('Yes') : t('Not yet: finish the profile')}
            tone={p.status === 'active' ? 'good' : 'todo'}
            onPress={p.status === 'active' ? undefined : edit}
          />
        </View>
      </View>

      {/* Current plan */}
      <View style={[s.card, s.plan]}>
        <View style={{ flex: 1, gap: 2 }}>
          <Text style={[ui.muted, { fontSize: 13 }]}>{t('Current plan')}</Text>
          <Text style={s.planName}>{t('Free')}</Text>
        </View>
        <Button title={t('Upgrade')} icon="diamond-outline" variant="gold" onPress={() => comingSoon(t)} />
      </View>

      {canChange ? (
        <View style={{ flexDirection: 'row', gap: space(3) }}>
          <View style={{ flex: 1 }}>
            <Button title={t('Edit profile')} icon="create-outline" variant="secondary" onPress={edit} />
          </View>
          <View style={{ flex: 1 }}>
            <Button title={t('Get verified')} icon="shield-checkmark-outline" variant="secondary" onPress={() => comingSoon(t)} />
          </View>
        </View>
      ) : null}

      {/* Kalyana Virunthu shortcuts */}
      <View style={s.virunthu}>
        <Text style={s.kicker}>{t('Kalyana Virunthu')}</Text>
        <Text style={[ui.body, { color: '#fff' }]}>{t('Meet families at the weddings you’re already going to.')}</Text>
        <View style={s.shortcuts}>
          <Shortcut icon="scan-outline" label={t('Scan invitation')} onPress={() => finishFirst.go('/scan')} />
          <Shortcut icon="calendar-outline" label={t('Upcoming ({n})', { n: upcoming.length })} onPress={() => router.push('/events')} />
          <Shortcut icon="time-outline" label={t('Past ({n})', { n: past.length })} onPress={() => router.push('/events')} />
        </View>
      </View>
    </TabScreen>
  );
}

function StatusRow({
  icon,
  label,
  value,
  tone,
  bar,
  onPress,
}: {
  icon: IconName;
  label: string;
  value: string;
  tone: 'good' | 'todo';
  bar?: number;
  onPress?: () => void;
}) {
  return (
    <Pressable onPress={onPress} disabled={!onPress} accessibilityRole={onPress ? 'button' : undefined} style={({ pressed }) => [s.row, pressed && { opacity: 0.7 }]}>
      <Ionicons name={icon} size={19} color={colors.muted} />
      <View style={{ flex: 1, gap: space(1.5) }}>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', gap: space(2) }}>
          <Text style={[ui.body, { fontSize: 14 }]}>{label}</Text>
          <Text style={[s.value, { color: tone === 'good' ? colors.success : colors.primary }]}>{value}</Text>
        </View>
        {bar != null ? (
          <View style={s.track}>
            <View style={[s.fill, { width: `${Math.max(4, Math.min(100, bar))}%` }]} />
          </View>
        ) : null}
      </View>
      {onPress ? <Ionicons name="chevron-forward" size={16} color={colors.faint} /> : null}
    </Pressable>
  );
}

function Shortcut({ icon, label, onPress }: { icon: IconName; label: string; onPress: () => void }) {
  return (
    <Pressable onPress={onPress} accessibilityRole="button" style={({ pressed }) => [s.shortcut, pressed && { opacity: 0.75 }]}>
      <View style={s.shortcutIcon}>
        <Ionicons name={icon} size={20} color={colors.gold} />
      </View>
      <Text style={s.shortcutText} numberOfLines={2}>
        {label}
      </Text>
    </Pressable>
  );
}

const s = StyleSheet.create({
  card: { backgroundColor: colors.surface, borderRadius: radius.lg, borderWidth: 1, borderColor: colors.border, padding: space(4), gap: space(4) },
  name: { fontSize: 18, fontFamily: fonts.display, color: colors.text },
  link: { color: colors.primary, fontFamily: fonts.semibold, fontSize: 14 },
  plus: {
    position: 'absolute',
    right: -2,
    bottom: -2,
    width: 26,
    height: 26,
    borderRadius: 13,
    backgroundColor: colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 2,
    borderColor: colors.surface,
  },
  pencil: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: colors.primarySoft,
    alignItems: 'center',
    justifyContent: 'center',
    alignSelf: 'flex-start',
  },
  rows: { borderTopWidth: 1, borderTopColor: colors.border, paddingTop: space(1) },
  row: { flexDirection: 'row', alignItems: 'center', gap: space(3), paddingVertical: space(2.5) },
  value: { fontSize: 14, fontFamily: fonts.semibold },
  track: { height: 6, borderRadius: 3, backgroundColor: colors.primarySoft, overflow: 'hidden' },
  fill: { height: 6, borderRadius: 3, backgroundColor: colors.primary },
  plan: { flexDirection: 'row', alignItems: 'center', gap: space(3) },
  planName: { fontSize: 16, fontFamily: fonts.display, color: colors.text },
  virunthu: { backgroundColor: colors.primaryDark, borderRadius: radius.lg, padding: space(4), gap: space(2) },
  kicker: { color: colors.gold, fontFamily: fonts.brand, fontSize: 20 },
  shortcuts: { flexDirection: 'row', gap: space(2), marginTop: space(2) },
  shortcut: { flex: 1, alignItems: 'center', gap: space(1.5), paddingVertical: space(2) },
  shortcutIcon: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: 'rgba(255,255,255,0.1)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  shortcutText: { color: '#fff', fontSize: 12, fontFamily: fonts.medium, textAlign: 'center' },
});
