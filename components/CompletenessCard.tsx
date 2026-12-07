import { Ionicons } from '@expo/vector-icons';
import { type Href, useRouter } from 'expo-router';
import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { colors, radius, space } from '@/constants/theme';
import { PART_ROUTE, type ProfilePart, profileCompleteness } from '@/services/completeness';
import { useT } from '@/state/language';
import type { Profile } from '@/types/domain';
import { Card, styles } from './ui';

type IconName = React.ComponentProps<typeof Ionicons>['name'];

const ICON: Record<ProfilePart, IconName> = {
  essentials: 'create-outline',
  photos: 'image-outline',
  about: 'chatbox-ellipses-outline',
  family: 'people-outline',
  career: 'briefcase-outline',
  partner: 'heart-outline',
  contact: 'call-outline',
};

interface Props {
  profile: Profile;
  /** True when the signed-in user is the bride/groom ("Write about yourself" instead of "about Meena"). */
  self: boolean;
}

/**
 * "Complete your profile": a slim bar with the percentage and the next one or two things to add, each a tappable
 * row. Hidden once the profile is complete.
 */
export function CompletenessCard({ profile, self }: Props) {
  const t = useT();
  const router = useRouter();
  const { percent, next } = profileCompleteness(profile);
  if (percent >= 100 || next.length === 0) return null;
  const first = profile.fullName.split(' ')[0];
  const label: Record<ProfilePart, string> = {
    essentials: t('Finish the profile'),
    photos: t('Add a photo'),
    about: self ? t('Write about yourself') : t('Write about {name}', { name: first }),
    family: t('Add family details'),
    career: t('Add work details'),
    partner: t('Add partner preferences'),
    contact: t('Add contact details'),
  };

  return (
    <Card style={{ gap: space(3) }}>
      <View style={{ flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between' }}>
        <Text style={styles.h2}>{t('Complete your profile')}</Text>
        <Text style={s.percent}>{percent}%</Text>
      </View>
      <View
        style={s.track}
        accessibilityRole="progressbar"
        accessibilityLabel={t('Complete your profile')}
        accessibilityValue={{ min: 0, max: 100, now: percent }}
      >
        <View style={[s.fill, { width: `${percent}%` }]} />
      </View>
      <View>
        {next.slice(0, 2).map((part, i) => (
          <Pressable
            key={part}
            onPress={() => router.push(PART_ROUTE[part] as Href)}
            accessibilityRole="button"
            style={({ pressed }) => [s.row, i > 0 && s.rowLine, pressed && { opacity: 0.7 }]}
          >
            <View style={s.icon}>
              <Ionicons name={ICON[part]} size={18} color={colors.primary} />
            </View>
            <Text style={[styles.body, { flex: 1, fontWeight: '600' }]}>{label[part]}</Text>
            <Ionicons name="chevron-forward" size={18} color={colors.faint} />
          </Pressable>
        ))}
      </View>
    </Card>
  );
}

const s = StyleSheet.create({
  percent: { fontSize: 15, fontWeight: '700', color: colors.accentInk },
  track: { height: 6, borderRadius: radius.pill, backgroundColor: colors.primarySoft, overflow: 'hidden' },
  fill: { height: '100%', borderRadius: radius.pill, backgroundColor: colors.primary },
  row: { flexDirection: 'row', alignItems: 'center', gap: space(3), minHeight: 48 },
  rowLine: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.border },
  icon: {
    width: 32,
    height: 32,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.primarySoft,
  },
});
