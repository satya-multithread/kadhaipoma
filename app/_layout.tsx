import {
  CormorantGaramond_600SemiBold,
  CormorantGaramond_700Bold,
  useFonts,
} from '@expo-google-fonts/cormorant-garamond';
import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import React from 'react';
import { KeyboardProvider } from 'react-native-keyboard-controller';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { colors, fonts } from '@/constants/theme';
import { SessionProvider, useSession } from '@/state/session';
import { ShortlistProvider } from '@/state/shortlist';
import { StoreProvider } from '@/state/store';

export default function RootLayout() {
  // Cormorant Garamond is the display face (docs/DESIGN.md). Fall back to the system font if it fails to load.
  const [fontsLoaded, fontError] = useFonts({
    CormorantGaramond_600SemiBold,
    CormorantGaramond_700Bold,
  });
  if (!fontsLoaded && !fontError) return null;

  return (
    <SafeAreaProvider>
      <KeyboardProvider>
        <SessionProvider>
          <StoreProvider>
            <ShortlistProvider>
              <StatusBar style="dark" />
              <Gate />
            </ShortlistProvider>
          </StoreProvider>
        </SessionProvider>
      </KeyboardProvider>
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
        headerTitleStyle: {
          color: colors.text,
          fontFamily: fonts.display,
          fontSize: 18,
        },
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
