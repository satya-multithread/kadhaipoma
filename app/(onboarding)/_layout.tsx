import { Stack } from 'expo-router';
import React from 'react';
import { Pressable, Text } from 'react-native';
import { stackHeader } from '@/constants/navigation';
import { colors } from '@/constants/theme';
import { useSession } from '@/state/session';
import { useT } from '@/state/language';

export default function OnboardingLayout() {
  const { signOut } = useSession();
  const t = useT();
  const signOutButton = () => (
    <Pressable onPress={signOut} accessibilityRole="button" hitSlop={8}>
      <Text style={{ color: colors.primary, fontWeight: '600' }}>{t('Sign out')}</Text>
    </Pressable>
  );

  return (
    <Stack
      screenOptions={{
        ...stackHeader,
        headerBackVisible: false,
        headerRight: signOutButton,
      }}
    >
      <Stack.Screen name="join" options={{ title: t('Join the family') }} />
      <Stack.Screen name="basics" options={{ title: t('Create profile') }} />
      <Stack.Screen name="birth" options={{ title: t('Birth details') }} />
      <Stack.Screen name="horoscope" options={{ title: t('Horoscope') }} />
    </Stack>
  );
}
