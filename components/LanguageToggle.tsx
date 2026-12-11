import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { colors, radius, space } from '@/constants/theme';
import { type Lang, useLanguage } from '@/state/language';

const CHOICES: { value: Lang; label: string; a11y: string }[] = [
  { value: 'en', label: 'English', a11y: 'English' },
  { value: 'ta', label: 'தமிழ்', a11y: 'Tamil, தமிழ்' },
];

/** English / தமிழ் switch. `onWine` for the welcome screen's wine background. */
export function LanguageToggle({ onWine }: { onWine?: boolean }) {
  const { lang, setLang } = useLanguage();
  return (
    <View
      accessibilityRole="radiogroup"
      accessibilityLabel="Language, மொழி"
      style={[s.wrap, onWine && { borderColor: colors.gold, backgroundColor: 'transparent' }]}
    >
      {CHOICES.map((c) => {
        const on = lang === c.value;
        return (
          <Pressable
            key={c.value}
            onPress={() => setLang(c.value)}
            accessibilityRole="radio"
            accessibilityLabel={c.a11y}
            accessibilityState={{ checked: on }}
            style={[s.item, on && (onWine ? { backgroundColor: colors.gold } : { backgroundColor: colors.primary })]}
          >
            <Text
              style={[
                s.text,
                { color: onWine ? colors.ivorySoft : colors.text },
                on && { color: onWine ? colors.primaryDark : '#fff' },
              ]}
            >
              {c.label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

const s = StyleSheet.create({
  wrap: {
    flexDirection: 'row',
    borderRadius: radius.pill,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
    padding: 3,
    alignSelf: 'flex-start',
  },
  item: {
    minHeight: 44,
    paddingHorizontal: space(4),
    borderRadius: radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  text: { fontSize: 15, fontWeight: '700' },
});
