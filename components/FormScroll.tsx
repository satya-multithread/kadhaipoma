import React from 'react';
import type { StyleProp, ViewStyle } from 'react-native';
import { KeyboardAwareScrollView } from 'react-native-keyboard-controller';

interface FormScrollProps {
  children: React.ReactNode;
  contentContainerStyle?: StyleProp<ViewStyle>;
}

/**
 * The scroll view for every screen with text fields. When the keyboard opens, or focus moves to another field,
 * it scrolls so the field being typed into sits just above the keyboard; earlier fields scroll off the top.
 * Use this instead of a plain ScrollView on any form (docs/DESIGN.md).
 */
export function FormScroll({ children, contentContainerStyle }: FormScrollProps) {
  return (
    <KeyboardAwareScrollView
      bottomOffset={32}
      keyboardShouldPersistTaps="handled"
      contentContainerStyle={contentContainerStyle}
    >
      {children}
    </KeyboardAwareScrollView>
  );
}
