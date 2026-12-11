import React from 'react';
import { Text, View } from 'react-native';
import { colors, space } from '@/constants/theme';
import { useLanguage } from '@/state/language';
import { describe } from './dateTimeText';
import { styles } from './ui';

/** Web preview fallback: the community picker has no web build, so use the browser's input. */
export function DateTimeField({
  label,
  mode,
  value,
  onChange,
}: {
  label: string;
  mode: 'date' | 'time';
  value: string;
  onChange: (v: string) => void;
  maximumDate?: Date;
  minimumDate?: Date;
  initial?: Date;
}) {
  const { lang } = useLanguage();
  return (
    <View style={{ marginBottom: space(4) }}>
      <Text style={styles.label}>{label}</Text>
      {React.createElement('input', {
        type: mode,
        value,
        'aria-label': label,
        onChange: (e: { target: { value: string } }) => onChange(e.target.value),
        style: {
          fontSize: 15,
          padding: 12,
          borderRadius: 8,
          border: `1px solid ${colors.border}`,
          color: colors.text,
          background: '#fff',
          fontFamily: 'inherit',
        },
      })}
      {value ? <Text style={[styles.hint, { color: colors.success }]}>✓ {describe(mode, value, lang)}</Text> : null}
    </View>
  );
}
