import { Ionicons } from '@expo/vector-icons';
import { useRouter, useSegments } from 'expo-router';
import React from 'react';
import { Pressable } from 'react-native';
import { colors } from '@/constants/theme';

/**
 * Web only (used by constants/navigation.web.tsx). In a browser a screen can load with nothing behind it: a refresh,
 * a shared link, or Safari reloading the tab after a report opened in a new one. The stack then shows no back arrow
 * and the family is stuck. This arrow is always there: it goes back when it can, and otherwise to the start, which
 * opens Matches with the tab bar.
 */
export function WebBackButton() {
  const router = useRouter();
  const segments = useSegments();
  const canGoBack = router.canGoBack();
  // Sign-up has its own Back inside each question; "/" would just bring them back here.
  if (!canGoBack && segments[0] === '(onboarding)') return null;
  return (
    <Pressable
      onPress={() => (canGoBack ? router.back() : router.replace('/'))}
      accessibilityRole="button"
      accessibilityLabel="Back"
      hitSlop={12}
      style={{ paddingHorizontal: 8, paddingVertical: 4, marginLeft: 4 }}
    >
      <Ionicons name="arrow-back" size={24} color={colors.primary} />
    </Pressable>
  );
}
