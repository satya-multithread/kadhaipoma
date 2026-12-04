import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import React from 'react';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { colors } from '@/constants/theme';
import { SessionProvider, useSession } from '@/state/session';
import { ShortlistProvider } from '@/state/shortlist';
import { StoreProvider } from '@/state/store';

export default function RootLayout() {
  return (
    <SafeAreaProvider>
      <SessionProvider>
        <StoreProvider>
          <ShortlistProvider>
            <StatusBar style="dark" />
            <Gate />
          </ShortlistProvider>
        </StoreProvider>
      </SessionProvider>
    </SafeAreaProvider>
  );
}

/**
 * The one place that decides which route group a user may see (CLAUDE.md):
 *   signed out            → (auth)
 *   onboarding not done   → (onboarding)
 *   onboarded             → (tabs) and the rest of the app
 * When a guard flips (sign in, finish onboarding, sign out) the router goes to "/", which redirects to the
 * right screen.
 */
function Gate() {
  const { status, account } = useSession();
  const signedIn = status === 'signedIn';
  const onboarded = signedIn && account?.onboardingStep === 'done';

  return (
    <Stack
      screenOptions={{
        headerTintColor: colors.primary,
        headerStyle: { backgroundColor: colors.bg },
        headerTitleStyle: { color: colors.text, fontWeight: '700' },
        contentStyle: { backgroundColor: colors.bg },
        headerShadowVisible: false,
      }}
    >
      <Stack.Screen name="index" options={{ headerShown: false }} />

      <Stack.Protected guard={!signedIn} redirectTo="/">
        <Stack.Screen name="(auth)" options={{ headerShown: false }} />
      </Stack.Protected>

      <Stack.Protected guard={signedIn && !onboarded} redirectTo="/">
        <Stack.Screen name="(onboarding)" options={{ headerShown: false }} />
      </Stack.Protected>

      <Stack.Protected guard={onboarded} redirectTo="/">
        <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
        <Stack.Screen name="event/[id]" options={{ title: 'Wedding' }} />
        <Stack.Screen name="profile/[id]" options={{ title: 'Profile' }} />
        <Stack.Screen name="scan" options={{ title: 'Scan invitation' }} />
        <Stack.Screen name="edit-profile" options={{ title: 'Edit details' }} />
        <Stack.Screen name="family/invite" options={{ title: 'Invite family' }} />
        <Stack.Screen name="interest/[profileId]" options={{ title: 'Send interest', presentation: 'modal' }} />
      </Stack.Protected>
    </Stack>
  );
}
