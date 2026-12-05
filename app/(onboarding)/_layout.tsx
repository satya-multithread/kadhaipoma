import { Stack } from 'expo-router';
import React from 'react';
import { Pressable, Text } from 'react-native';
import { wineHeader } from '@/constants/navigation';
import { colors } from '@/constants/theme';
import { useSession } from '@/state/session';

export default function OnboardingLayout() {
  const { signOut } = useSession();
  const signOutButton = () => (
    <Pressable onPress={signOut} accessibilityRole="button" hitSlop={8}>
      <Text style={{ color: colors.gold, fontWeight: '600' }}>Sign out</Text>
    </Pressable>
  );

  return (
    <Stack
      screenOptions={{
        ...wineHeader,
        headerBackVisible: false,
        headerRight: signOutButton,
      }}
    >
      <Stack.Screen name="join" options={{ title: 'Join the family' }} />
      <Stack.Screen name="basics" options={{ title: 'Create profile' }} />
      <Stack.Screen name="birth" options={{ title: 'Birth details' }} />
      <Stack.Screen name="horoscope" options={{ title: 'Horoscope' }} />
      <Stack.Screen name="interests" options={{ title: 'Interests' }} />
    </Stack>
  );
}
