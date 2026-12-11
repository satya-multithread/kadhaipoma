import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import React from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { colors } from '@/constants/theme';
import { useT } from '@/state/language';
import { useShortlist } from '@/state/shortlist';

/**
 * The bell at the top right of every tab: a light round icon button, with a small wine dot when something new happened
 * (a family invited us to talk, or accepted our invite). No red badges or counts, to keep it calm.
 */
export function Bell() {
  const router = useRouter();
  const t = useT();
  const { unread } = useShortlist();
  return (
    <Pressable
      onPress={() => router.push('/notifications')}
      accessibilityRole="button"
      accessibilityLabel={unread > 0 ? t('Notifications, {n} new', { n: unread }) : t('Notifications')}
      hitSlop={6}
      style={({ pressed }) => [s.btn, pressed && { opacity: 0.7 }]}
    >
      <Ionicons name={unread > 0 ? 'notifications' : 'notifications-outline'} size={22} color={colors.text} />
      {unread > 0 && <View style={s.dot} />}
    </Pressable>
  );
}

/** The shield beside the bell on every tab: opens the Safety centre ("why Kadhaipoma is safer"). */
export function SafetyButton() {
  const router = useRouter();
  const t = useT();
  return (
    <Pressable
      onPress={() => router.push('/safety')}
      accessibilityRole="button"
      accessibilityLabel={t('Safety centre')}
      hitSlop={6}
      style={({ pressed }) => [
        s.btn,
        { backgroundColor: colors.primaryTint, borderColor: colors.primaryTint },
        pressed && { opacity: 0.7 },
      ]}
    >
      <Ionicons name="shield-checkmark" size={20} color={colors.primary} />
    </Pressable>
  );
}

const s = StyleSheet.create({
  btn: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
  },
  dot: {
    position: 'absolute',
    top: 10,
    right: 11,
    width: 9,
    height: 9,
    borderRadius: 5,
    backgroundColor: colors.primary,
    borderWidth: 1.5,
    borderColor: colors.surface,
  },
});
