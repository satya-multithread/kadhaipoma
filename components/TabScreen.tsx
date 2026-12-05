import { LinearGradient } from 'expo-linear-gradient';
import React from 'react';
import { ScrollView, type StyleProp, View, type ViewStyle } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { colors, radius, space, wineGradient } from '@/constants/theme';

interface TabScreenProps {
  /** Shown on the wine band at the top (usually a ScreenHeader). */
  header: React.ReactNode;
  children: React.ReactNode;
  contentContainerStyle?: StyleProp<ViewStyle>;
}

/**
 * A tab screen: a wine band with the screen's title under the status bar (like the welcome screen), then the light
 * ivory content area that scrolls beneath it (docs/DESIGN.md).
 */
export function TabScreen({ header, children, contentContainerStyle }: TabScreenProps) {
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
        {header}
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
