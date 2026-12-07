import { Ionicons } from '@expo/vector-icons';
import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { colors, space } from '@/constants/theme';
import { useT } from '@/state/language';

interface CountStepperProps {
  label: string;
  value: number;
  onChange: (n: number) => void;
  max?: number;
}

/** A small − n + counter for a label, e.g. "Elder brothers  − 1 +". Buttons are 44 pt touch targets. */
export function CountStepper({ label, value, onChange, max = 9 }: CountStepperProps) {
  const t = useT();
  return (
    <View style={s.row}>
      <Text style={s.label}>{label}</Text>
      <Pressable
        onPress={() => onChange(Math.max(0, value - 1))}
        disabled={value === 0}
        accessibilityRole="button"
        accessibilityLabel={`${t('Fewer')}: ${label}`}
        style={({ pressed }) => [s.btn, value === 0 && { opacity: 0.35 }, pressed && { opacity: 0.6 }]}
      >
        <Ionicons name="remove" size={20} color={colors.primary} />
      </Pressable>
      <Text style={s.value} accessibilityLabel={`${label}: ${value}`}>
        {value}
      </Text>
      <Pressable
        onPress={() => onChange(Math.min(max, value + 1))}
        disabled={value >= max}
        accessibilityRole="button"
        accessibilityLabel={`${t('More')}: ${label}`}
        style={({ pressed }) => [s.btn, pressed && { opacity: 0.6 }]}
      >
        <Ionicons name="add" size={20} color={colors.primary} />
      </Pressable>
    </View>
  );
}

const s = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: space(2), minHeight: 48 },
  label: { flex: 1, fontSize: 16, color: colors.text },
  btn: {
    width: 44,
    height: 44,
    borderRadius: 22,
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.surface,
  },
  value: { minWidth: 28, textAlign: 'center', fontSize: 17, fontWeight: '700', color: colors.text },
});
