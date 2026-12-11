import { Tabs } from 'expo-router/js-tabs';
import React, { useEffect } from 'react';
import { Ionicons } from '@expo/vector-icons';
import { Platform } from 'react-native';
import type { IconName } from '@/components/ui';
import { colors, fonts } from '@/constants/theme';
import { listMyWeddings } from '@/services/discovery';
import { useSession } from '@/state/session';
import { useShortlist } from '@/state/shortlist';
import { useStore } from '@/state/store';
import { useLanguage } from '@/state/language';

/** Warm grey for idle tabs on the white bar. */
const TAB_IDLE = colors.muted;

/** Outline when idle, filled wine when active (docs/DESIGN.md). */
function TabIcon({ name, focused }: { name: string; focused: boolean }) {
  return (
    <Ionicons
      name={(focused ? name : `${name}-outline`) as IconName}
      size={23}
      color={focused ? colors.primary : TAB_IDLE}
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
  const { waiting } = useShortlist();
  const { lang, t } = useLanguage();
  // Tab labels are short in Tamil so they fit under the icons.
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
        tabBarInactiveTintColor: TAB_IDLE,
        tabBarLabelStyle: { fontSize: 12, fontFamily: fonts.semibold },
        tabBarItemStyle: { paddingHorizontal: 0 },
        tabBarStyle: {
          backgroundColor: colors.surface,
          borderTopColor: colors.border,
          borderTopWidth: 1,
          ...(Platform.OS === 'web' ? { height: 64, paddingTop: 6 } : {}),
        },
        headerShown: false,
        headerStyle: { backgroundColor: colors.bg },
        headerTitleStyle: { color: colors.text, fontFamily: fonts.display },
        headerShadowVisible: false,
        sceneStyle: { backgroundColor: colors.bg },
      }}
    >
      {/* Bottom bar (founder, 2026-12-11): Home, Matches, Shortlisted, Inbox, Events. Everything rarely used, including
          the full profile, lives in the ☰ menu (components/SideMenu.tsx). */}
      <Tabs.Screen name="home" options={{ title: lang === 'ta' ? 'முகப்பு' : 'Home', tabBarIcon: icon('home') }} />
      <Tabs.Screen name="matches" options={{ title: t('Matches'), tabBarIcon: icon('people') }} />
      {/* Shortlisted: the heart list (the profile's shared shortlist). Route name kept. */}
      <Tabs.Screen name="shortlist" options={{ title: lang === 'ta' ? 'பட்டியல்' : 'Shortlisted', tabBarIcon: icon('heart') }} />
      {/* Inbox: invites sent and received; conversations live inside each accepted profile. Route name kept. */}
      <Tabs.Screen
        name="invites"
        options={{
          title: lang === 'ta' ? 'இன்பாக்ஸ்' : 'Inbox',
          tabBarIcon: icon('mail'),
          tabBarBadge: waiting.length > 0 ? waiting.length : undefined,
          tabBarBadgeStyle: { backgroundColor: colors.primary, color: '#fff', fontSize: 11, fontWeight: '700' },
        }}
      />
      {/* Events: Kalyana Virunthu, the weddings they're going to. Route name kept. */}
      <Tabs.Screen name="events" options={{ title: lang === 'ta' ? 'நிகழ்வுகள்' : 'Events', tabBarIcon: icon('flower') }} />
      {/* The full profile: opened from Home ("View my profile") and the ☰ menu, not the bar. Only its button is
          hidden: `href: null` also took away its web address, so "View my profile" bounced back to Home on the web. */}
      <Tabs.Screen
        name="profile"
        options={{ title: t('Profile'), tabBarButton: () => null, tabBarItemStyle: { display: 'none' } }}
      />
    </Tabs>
  );
}
