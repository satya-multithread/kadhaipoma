import React from 'react';
import { type StyleProp, StyleSheet, View, type ViewStyle } from 'react-native';
import { KeyboardAwareScrollView, KeyboardStickyView } from 'react-native-keyboard-controller';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { colors, space } from '@/constants/theme';

interface FormScrollProps {
  children: React.ReactNode;
  contentContainerStyle?: StyleProp<ViewStyle>;
  /** The form's main button. It sits at the bottom and rides up above the keyboard, so it's never hidden. */
  footer?: React.ReactNode;
}

/**
 * The scroll view for every screen with text fields. When the keyboard opens, or focus moves to another field,
 * it scrolls so the field being typed into sits just above the keyboard; earlier fields scroll off the top.
 * Pass the main button as `footer` so it stays visible above the keyboard too (docs/DESIGN.md).
 */
export function FormScroll({ children, contentContainerStyle, footer }: FormScrollProps) {
  const insets = useSafeAreaInsets();
  return (
    <View style={{ flex: 1 }}>
      <KeyboardAwareScrollView
        bottomOffset={footer ? 112 : 32}
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={contentContainerStyle}
      >
        {children}
      </KeyboardAwareScrollView>
      {footer ? (
        <KeyboardStickyView offset={{ closed: 0, opened: insets.bottom }}>
          <View style={[s.footer, { paddingBottom: space(3) + insets.bottom }]}>{footer}</View>
        </KeyboardStickyView>
      ) : null}
    </View>
  );
}

const s = StyleSheet.create({
  footer: {
    paddingHorizontal: space(4),
    paddingTop: space(3),
    backgroundColor: colors.bg,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.border,
  },
});
