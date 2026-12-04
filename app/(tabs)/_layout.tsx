import { Tabs } from 'expo-router/js-tabs';
import React, { useEffect } from 'react';
import { Text } from 'react-native';
import { colors } from '@/constants/theme';
import { listMyWeddings } from '@/services/discovery';
import { useSession } from '@/state/session';
import { useStore } from '@/state/store';

const icon = (glyph: string) => ({ focused }: { focused: boolean }) => (
  <Text style={{ fontSize: 20, opacity: focused ? 1 : 0.55 }}>{glyph}</Text>
);

export default function TabsLayout() {
  const { activeProfile } = useSession();
  const { dispatch } = useStore();
  const profileId = activeProfile?.id;

  // Load the weddings this profile is already attending (a fresh list per profile).
  useEffect(() => {
    if (!profileId) return;
    let live = true;
    listMyWeddings(profileId).then((events) => live && dispatch({ type: 'loadForProfile', profileId, events }));
    return () => {
      live = false;
    };
  }, [profileId, dispatch]);

  return (
    <Tabs
      screenOptions={{
        tabBarActiveTintColor: colors.primary,
        tabBarInactiveTintColor: colors.muted,
        headerStyle: { backgroundColor: colors.bg },
        headerTitleStyle: { color: colors.text, fontWeight: '700' },
        headerShadowVisible: false,
        sceneStyle: { backgroundColor: colors.bg },
      }}
    >
      <Tabs.Screen name="matches" options={{ title: 'Matches', tabBarIcon: icon('💞') }} />
      <Tabs.Screen name="shortlist" options={{ title: 'Shortlist', tabBarIcon: icon('⭐') }} />
      <Tabs.Screen name="events" options={{ title: 'Weddings', tabBarIcon: icon('💐') }} />
      <Tabs.Screen name="common-room" options={{ title: 'Common room', tabBarIcon: icon('🏡') }} />
      <Tabs.Screen name="profile" options={{ title: 'Profile', tabBarIcon: icon('👤') }} />
    </Tabs>
  );
}
