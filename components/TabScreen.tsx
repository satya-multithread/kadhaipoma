import React, { useState } from 'react';
import { ScrollView, type StyleProp, StyleSheet, View, type ViewStyle } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { colors, space } from '@/constants/theme';
import { ActingForSwitcher } from './ActingForSwitcher';
import { Bell } from './Bell';

interface TabScreenProps {
  /** The screen's title at the top (usually a ScreenHeader). */
  header: React.ReactNode;
  children: React.ReactNode;
  contentContainerStyle?: StyleProp<ViewStyle>;
  /** An extra round icon button beside the bell, e.g. Settings on the Profile tab. */
  right?: React.ReactNode;
  /** A bar fixed under the content, just above the tab bar (Sort / Filter on Matches). */
  footer?: React.ReactNode;
}

/**
 * A tab screen: a clean white header (title on the left, round icon buttons on the right) and the off-white content
 * that scrolls beneath it. A hairline appears under the header once the content scrolls (docs/DESIGN.md).
 */
export function TabScreen({ header, children, contentContainerStyle, right, footer }: TabScreenProps) {
  const insets = useSafeAreaInsets();
  const [scrolled, setScrolled] = useState(false);
  return (
    <View style={{ flex: 1, backgroundColor: colors.bg }}>
      <View
        style={[
          s.header,
          { paddingTop: insets.top + space(3) },
          { borderBottomColor: scrolled ? colors.border : colors.surface },
        ]}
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
      </View>
      <ScrollView
        scrollEventThrottle={32}
        onScroll={(e) => {
          const y = e.nativeEvent.contentOffset.y > 2;
          if (y !== scrolled) setScrolled(y);
        }}
        contentContainerStyle={[
          { padding: space(4), paddingTop: space(4), paddingBottom: space(10), gap: space(4) },
          contentContainerStyle,
        ]}
      >
        {children}
      </ScrollView>
      {footer}
    </View>
  );
}

const s = StyleSheet.create({
  header: {
    backgroundColor: colors.surface,
    paddingHorizontal: space(4),
    paddingBottom: space(4),
    borderBottomWidth: 1,
  },
});
