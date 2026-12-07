import { Stack } from 'expo-router';
import React from 'react';
import { stackHeader } from '@/constants/navigation';

export default function AuthLayout() {
  return (
    <Stack
      screenOptions={{
        ...stackHeader,
      }}
    >
      <Stack.Screen name="welcome" options={{ headerShown: false }} />
      <Stack.Screen name="sign-in" options={{ title: 'Sign in' }} />
      <Stack.Screen name="verify" options={{ title: 'Enter code' }} />
    </Stack>
  );
}
