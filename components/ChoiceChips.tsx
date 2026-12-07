import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { colors, space } from '@/constants/theme';
import { styles } from './ui';

export interface ChipOption {
  value: string;
  label: string;
}

interface ChoiceChipsProps {
  label: string;
  options: ChipOption[];
  /** One value for single choice, several for multi choice. */
  selected: string[];
  onToggle: (value: string) => void;
}

/** A labelled group of tappable chips, for single or multi choice. */
export function ChoiceChips({ label, options, selected, onToggle }: ChoiceChipsProps) {
  return (
    <View style={{ marginBottom: space(4) }}>
      <Text style={styles.label}>{label}</Text>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space(2) }}>
        {options.map((o) => {
          const on = selected.includes(o.value);
          return (
            <Pressable
              key={o.value}
              onPress={() => onToggle(o.value)}
              accessibilityRole="button"
              accessibilityState={{ selected: on }}
              style={[s.chip, on && s.chipOn]}
            >
              <Text style={[s.text, on && { color: '#fff' }]}>{o.label}</Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

const s = StyleSheet.create({
  chip: {
    paddingHorizontal: space(3.5),
    paddingVertical: space(2),
    minHeight: 44,
    justifyContent: 'center',
    borderRadius: 999,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
  },
  chipOn: { backgroundColor: colors.primary, borderColor: colors.primary },
  text: { fontSize: 14, fontWeight: '600', color: colors.text },
});
