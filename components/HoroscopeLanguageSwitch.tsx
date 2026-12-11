import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { colors, fonts, radius, space } from '@/constants/theme';
import { type Lang, useHoroscopeLanguage, useLanguage } from '@/state/language';

/**
 * "Horoscope in: தமிழ் | English" (founder, 2026-12-11). Horoscope charts, porutham and reports are in Tamil by
 * default; English is optional. Families whose mother tongue isn't Tamil see a short note that their language is
 * coming, and that English is there for now.
 */
export function HoroscopeLanguageSwitch({ motherTongue }: { motherTongue?: string }) {
  const { t } = useLanguage();
  const { lang, setLang } = useHoroscopeLanguage();
  const notTamil = !!motherTongue && motherTongue !== 'Tamil';
  const option = (value: Lang, label: string) => {
    const on = lang === value;
    return (
      <Pressable
        key={value}
        onPress={() => setLang(value)}
        accessibilityRole="radio"
        accessibilityState={{ selected: on }}
        style={[s.option, on && s.optionOn]}
      >
        <Text style={[s.optionText, on && s.optionTextOn]}>{label}</Text>
      </Pressable>
    );
  };
  return (
    <View style={{ gap: space(2) }}>
      <View style={s.row}>
        <Text style={s.label}>{t('Horoscope in')}</Text>
        <View style={s.toggle} accessibilityRole="radiogroup">
          {option('ta', 'தமிழ்')}
          {option('en', 'English')}
        </View>
      </View>
      {notTamil ? (
        <Text style={s.note}>
          {t('We’re launching soon in your native language. For now, please use English if you can’t follow the horoscope in Tamil.')}
        </Text>
      ) : null}
    </View>
  );
}

const s = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: space(3) },
  label: { fontSize: 14, color: colors.muted, fontFamily: fonts.medium },
  toggle: { flexDirection: 'row', borderRadius: radius.pill, borderWidth: 1, borderColor: colors.border, overflow: 'hidden' },
  option: { minHeight: 36, paddingHorizontal: space(3), justifyContent: 'center', backgroundColor: colors.surface },
  optionOn: { backgroundColor: colors.primary },
  optionText: { fontSize: 14, color: colors.text, fontWeight: '600' },
  optionTextOn: { color: '#fff' },
  note: { fontSize: 13, lineHeight: 18, color: colors.muted },
});
