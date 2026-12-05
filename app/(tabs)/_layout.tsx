import { Tabs } from 'expo-router/js-tabs';
import React, { useEffect } from 'react';
import { Ionicons } from '@expo/vector-icons';
import { Platform } from 'react-native';
import type { IconName } from '@/components/ui';
import { colors, fonts } from '@/constants/theme';
import { listMyWeddings } from '@/services/discovery';
import { useSession } from '@/state/session';
import { useStore } from '@/state/store';

/** Soft ivory for idle tabs on the wine bar. */
const TAB_IDLE = 'rgba(241,228,214,0.62)';

/** Outline when idle, filled gold when active (docs/DESIGN.md). */
function TabIcon({ name, focused }: { name: string; focused: boolean }) {
  return (
    <Ionicons
      name={(focused ? name : `${name}-outline`) as IconName}
      size={23}
      color={focused ? colors.gold : TAB_IDLE}
    />
  );
}

function icon(name: string) {
  function Icon({ focused }: { focused: boolean }) {
    return <TabIcon name={name} focused={focused} />;
  }
  return Icon;
}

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
        tabBarActiveTintColor: colors.gold,
        tabBarInactiveTintColor: TAB_IDLE,
        tabBarLabelStyle: { fontSize: 10, fontWeight: '600' },
        tabBarItemStyle: { paddingHorizontal: 0 },
        tabBarStyle: {
          backgroundColor: colors.primaryDark,
          borderTopColor: 'rgba(227,194,122,0.25)',
          ...(Platform.OS === 'web' ? { height: 64, paddingTop: 6 } : {}),
        },
        headerShown: false,
        headerStyle: { backgroundColor: colors.bg },
        headerTitleStyle: { color: colors.text, fontFamily: fonts.display },
        headerShadowVisible: false,
        sceneStyle: { backgroundColor: colors.bg },
      }}
    >
      <Tabs.Screen name="matches" options={{ title: 'Matches', tabBarIcon: icon('heart') }} />
      <Tabs.Screen name="shortlist" options={{ title: 'Shortlist', tabBarIcon: icon('star') }} />
      <Tabs.Screen name="events" options={{ title: 'Weddings', tabBarIcon: icon('flower') }} />
      <Tabs.Screen name="common-room" options={{ title: 'Common room', tabBarIcon: icon('chatbubbles') }} />
      <Tabs.Screen name="profile" options={{ title: 'Profile', tabBarIcon: icon('person-circle') }} />
    </Tabs>
  );
}
