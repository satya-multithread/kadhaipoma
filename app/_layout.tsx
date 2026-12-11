import { CormorantGaramond_700Bold, useFonts } from '@expo-google-fonts/cormorant-garamond';
import {
  PlusJakartaSans_500Medium,
  PlusJakartaSans_600SemiBold,
  PlusJakartaSans_700Bold,
} from '@expo-google-fonts/plus-jakarta-sans';
import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import React from 'react';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { KeyboardProvider } from 'react-native-keyboard-controller';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { NoScreenCapture } from '@/components/NoScreenCapture';
import { stackHeader } from '@/constants/navigation';
import { communityState } from '@/services/community';
import { SessionProvider, useSession } from '@/state/session';
import { ShortlistProvider } from '@/state/shortlist';
import { StoreProvider } from '@/state/store';
import { LanguageProvider, useT } from '@/state/language';

export default function RootLayout() {
  // Plus Jakarta Sans for headings, Cormorant Garamond for the wordmark (docs/DESIGN.md). System font if they fail.
  const [fontsLoaded, fontError] = useFonts({
    CormorantGaramond_700Bold,
    PlusJakartaSans_500Medium,
    PlusJakartaSans_600SemiBold,
    PlusJakartaSans_700Bold,
  });
  if (!fontsLoaded && !fontError) return null;

  // GestureHandlerRootView is outermost so the chat's swipe and long-press work (CometChat UI Kit).
  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <SafeAreaProvider>
        <LanguageProvider>
          <KeyboardProvider>
            <SessionProvider>
              <StoreProvider>
                <ShortlistProvider>
                  <StatusBar style="dark" />
                  <NoScreenCapture />
                  <Gate />
                </ShortlistProvider>
              </StoreProvider>
            </SessionProvider>
          </KeyboardProvider>
        </LanguageProvider>
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}

/**
 * The one place that decides which route group a user may see (CLAUDE.md):
 *   signed out            → (auth)
 *   onboarding not done   → (onboarding)
 *   onboarded             → (tabs) and the rest of the app
 *   profile's religion not served yet, or not given → only app/community.tsx (services/community.ts). This runs on
 *                           every launch, so testers from before the rule see it too.
 * When a guard flips (sign in, finish onboarding, sign out) the router goes to "/", which redirects to the
 * right screen.
 */
function Gate() {
  const { status, account, activeProfile } = useSession();
  const signedIn = status === 'signedIn';
  const onboarded = signedIn && account?.onboardingStep === 'done';
  const held = signedIn && communityState(activeProfile) !== 'open';
  const t = useT();

  return (
    <Stack
      screenOptions={{
        ...stackHeader,
      }}
    >
      <Stack.Screen name="index" options={{ headerShown: false }} />

      <Stack.Protected guard={!signedIn} redirectTo="/">
        <Stack.Screen name="(auth)" options={{ headerShown: false }} />
      </Stack.Protected>

      <Stack.Protected guard={signedIn} redirectTo="/">
        <Stack.Screen name="community" options={{ headerShown: false }} />
      </Stack.Protected>

      <Stack.Protected guard={signedIn && !onboarded && !held} redirectTo="/">
        <Stack.Screen name="(onboarding)" options={{ headerShown: false }} />
      </Stack.Protected>

      <Stack.Protected guard={onboarded && !held} redirectTo="/">
        <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
        <Stack.Screen name="event/[id]" options={{ title: t('Wedding') }} />
        <Stack.Screen name="profile/[id]" options={{ title: t('Profile') }} />
        <Stack.Screen name="scan" options={{ title: t('Scan invitation') }} />
        <Stack.Screen name="edit-profile" options={{ title: t('Edit details') }} />
        <Stack.Screen name="family/invite" options={{ title: t('Invite family') }} />
        <Stack.Screen name="interest/[profileId]" options={{ title: t('Kadhaipoma?'), presentation: 'modal' }} />
        <Stack.Screen name="finish-profile" options={{ title: t('Finish the profile') }} />
        <Stack.Screen name="finish-photo" options={{ title: t('Add a photo') }} />
        <Stack.Screen name="finish-interests" options={{ title: t('Interests') }} />
        <Stack.Screen name="match-preferences" options={{ title: t('Partner preferences'), headerBackVisible: false, gestureEnabled: false }} />
        <Stack.Screen name="notifications" options={{ title: t('Notifications') }} />
        <Stack.Screen name="conversation/[id]" options={{ title: t('Conversation') }} />
        <Stack.Screen name="settings/index" options={{ title: t('Settings') }} />
        <Stack.Screen name="settings/hidden" options={{ title: t('Hidden profiles') }} />
        <Stack.Screen name="settings/purchases" options={{ title: t('My purchases') }} />
        <Stack.Screen name="settings/payments" options={{ title: t('Payment methods') }} />
        <Stack.Screen name="settings/help" options={{ title: t('Help & support') }} />
        <Stack.Screen name="settings/legal" options={{ title: '' }} />
        <Stack.Screen name="safety" options={{ title: t('Safety centre') }} />
        <Stack.Screen name="birth-details" options={{ title: t('Birth details') }} />
        <Stack.Screen name="married" options={{ headerShown: false }} />
        <Stack.Screen name="photos" options={{ title: t('Photos') }} />
        <Stack.Screen name="edit/[section]" options={{ title: '' }} />
        <Stack.Screen name="add-child/index" options={{ title: t('Add a son or daughter') }} />
        <Stack.Screen name="add-child/birth" options={{ title: t('Birth details') }} />
      </Stack.Protected>
    </Stack>
  );
}
