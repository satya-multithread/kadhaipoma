import { LinearGradient } from 'expo-linear-gradient';
import React from 'react';
import { ScrollView, type StyleProp, View, type ViewStyle } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { colors, radius, space, wineGradient } from '@/constants/theme';
import { ActingForSwitcher } from './ActingForSwitcher';
import { Bell } from './Bell';

interface TabScreenProps {
  /** Shown on the wine band at the top (usually a ScreenHeader). */
  header: React.ReactNode;
  children: React.ReactNode;
  contentContainerStyle?: StyleProp<ViewStyle>;
  /** An extra button beside the bell, e.g. Settings on the Profile tab. */
  right?: React.ReactNode;
}

/**
 * A tab screen: a wine band with the screen's title under the status bar (like the welcome screen) and the bell
 * at the top right, then the light ivory content area that scrolls beneath it (docs/DESIGN.md).
 */
export function TabScreen({ header, children, contentContainerStyle, right }: TabScreenProps) {
  const insets = useSafeAreaInsets();
  return (
    <View style={{ flex: 1, backgroundColor: colors.bg }}>
      <LinearGradient
        colors={wineGradient}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={{
          paddingTop: insets.top + space(3),
          paddingHorizontal: space(4),
          paddingBottom: space(5),
          borderBottomLeftRadius: radius.lg,
          borderBottomRightRadius: radius.lg,
        }}
      >
        <View style={{ flexDirection: 'row', alignItems: 'flex-start', gap: space(2) }}>
          <View style={{ flex: 1 }}>
            {/* A family member running two profiles sees whose they're acting for, and can switch. */}
            <ActingForSwitcher />
            {header}
          </View>
          {right}
          <Bell />
        </View>
      </LinearGradient>
      <ScrollView
        contentContainerStyle={[
          { padding: space(4), paddingTop: space(4), paddingBottom: space(10), gap: space(4) },
          contentContainerStyle,
        ]}
      >
        {children}
      </ScrollView>
    </View>
  );
}
