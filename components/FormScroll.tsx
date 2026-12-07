import React, { createContext, useCallback, useContext, useMemo, useRef } from 'react';
import { type StyleProp, StyleSheet, View, type ViewStyle } from 'react-native';
import {
  KeyboardAwareScrollView,
  type KeyboardAwareScrollViewRef,
  KeyboardStickyView,
} from 'react-native-keyboard-controller';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { colors, space } from '@/constants/theme';

interface FormScrollProps {
  children: React.ReactNode;
  contentContainerStyle?: StyleProp<ViewStyle>;
  /** The form's main button. It sits at the bottom and rides up above the keyboard, so it's never hidden. */
  footer?: React.ReactNode;
}

type ViewInstance = React.ComponentRef<typeof View>;

interface FormScrollApi {
  /**
   * Scrolls so `view` sits at the top of the visible area. For a field whose suggestions open below it (place
   * search): with the field at the top, the list has the room above the keyboard instead of hiding behind it.
   */
  bringToTop: (view: ViewInstance | null) => void;
}

const FormScrollContext = createContext<FormScrollApi>({ bringToTop: () => {} });

/** Lets a field inside a FormScroll ask to be scrolled to the top (no-op outside one). */
export function useFormScroll(): FormScrollApi {
  return useContext(FormScrollContext);
}

/**
 * The scroll view for every screen with text fields. When the keyboard opens, or focus moves to another field,
 * it scrolls so the field being typed into sits just above the keyboard; earlier fields scroll off the top.
 * Pass the main button as `footer` so it stays visible above the keyboard too (docs/DESIGN.md).
 */
export function FormScroll({ children, contentContainerStyle, footer }: FormScrollProps) {
  const insets = useSafeAreaInsets();
  const scrollRef = useRef<KeyboardAwareScrollViewRef>(null);
  const contentRef = useRef<ViewInstance>(null);
  const bringToTop = useCallback((view: ViewInstance | null) => {
    const content = contentRef.current;
    if (!view || !content) return;
    view.measureLayout(content, (_x: number, y: number) => {
      scrollRef.current?.scrollTo({ y: Math.max(0, y - space(3)), animated: true });
    });
  }, []);
  const api = useMemo(() => ({ bringToTop }), [bringToTop]);
  // The children sit in one measuring View, so the caller's `gap` has to be applied there to space them out.
  const gap = StyleSheet.flatten(contentContainerStyle)?.gap;
  return (
    <View style={{ flex: 1 }}>
      <KeyboardAwareScrollView
        ref={scrollRef}
        bottomOffset={footer ? 112 : 32}
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={contentContainerStyle}
      >
        <View ref={contentRef} collapsable={false} style={gap != null ? { gap } : undefined}>
          <FormScrollContext.Provider value={api}>{children}</FormScrollContext.Provider>
        </View>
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
