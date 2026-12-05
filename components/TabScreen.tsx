import React from 'react';
import { ScrollView, type StyleProp, type ViewStyle } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { colors, space } from '@/constants/theme';

interface TabScreenProps {
  children: React.ReactNode;
  contentContainerStyle?: StyleProp<ViewStyle>;
}

/** A tab screen: no navigation header, the screen draws its own serif title under the status bar. */
export function TabScreen({ children, contentContainerStyle }: TabScreenProps) {
  return (
    <SafeAreaView edges={['top']} style={{ flex: 1, backgroundColor: colors.bg }}>
      <ScrollView
        contentContainerStyle={[
          {
            padding: space(4),
            paddingTop: space(3),
            paddingBottom: space(10),
            gap: space(4),
          },
          contentContainerStyle,
        ]}
      >
        {children}
      </ScrollView>
    </SafeAreaView>
  );
}
