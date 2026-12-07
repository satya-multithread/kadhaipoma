import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import React from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { colors } from '@/constants/theme';
import { useT } from '@/state/language';
import { useShortlist } from '@/state/shortlist';

/**
 * The bell at the top right of every tab: gold on wine, with a small gold dot when something new happened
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
      <Ionicons name={unread > 0 ? 'notifications' : 'notifications-outline'} size={24} color={colors.gold} />
      {unread > 0 && <View style={s.dot} />}
    </Pressable>
  );
}

const s = StyleSheet.create({
  btn: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center', marginRight: -6 },
  dot: {
    position: 'absolute',
    top: 9,
    right: 10,
    width: 9,
    height: 9,
    borderRadius: 5,
    backgroundColor: colors.gold,
    borderWidth: 1.5,
    borderColor: colors.primaryDark,
  },
});
