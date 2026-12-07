import { Ionicons } from '@expo/vector-icons';
import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { colors, space } from '@/constants/theme';
import { useT } from '@/state/language';

interface RangeStepperProps {
  label: string;
  /** null = any (no range chosen). */
  value: [number, number] | null;
  onChange: (v: [number, number] | null) => void;
  min: number;
  max: number;
  /** The range offered when they tap "Choose a range". */
  start: [number, number];
  /** How a value reads, e.g. 66 → "5′6″". */
  format?: (n: number) => string;
  /** Shown when no range is chosen, e.g. "Any age". */
  anyText: string;
}

/**
 * A "from – to" range with − / + buttons (44 pt), or "Any" until they choose one. Used for partner preferences
 * (age, height), where typing digits would invite mistakes.
 */
export function RangeStepper({ label, value, onChange, min, max, start, format = String, anyText }: RangeStepperProps) {
  const t = useT();
  if (!value) {
    return (
      <View style={s.row}>
        <View style={{ flex: 1 }}>
          <Text style={s.label}>{label}</Text>
          <Text style={s.any}>{anyText}</Text>
        </View>
        <Pressable
          onPress={() => onChange(start)}
          accessibilityRole="button"
          style={({ pressed }) => [s.link, pressed && { opacity: 0.6 }]}
        >
          <Text style={s.linkText}>{t('Choose a range')}</Text>
        </Pressable>
      </View>
    );
  }
  const [lo, hi] = value;
  return (
    <View style={{ gap: space(1) }}>
      <View style={s.row}>
        <Text style={[s.label, { flex: 1 }]}>{label}</Text>
        <Pressable
          onPress={() => onChange(null)}
          accessibilityRole="button"
          style={({ pressed }) => [s.link, pressed && { opacity: 0.6 }]}
        >
          <Text style={s.linkText}>{t('Any')}</Text>
        </Pressable>
      </View>
      <View style={s.row}>
        <Stepper
          label={t('From')}
          text={format(lo)}
          onLess={lo > min ? () => onChange([lo - 1, hi]) : undefined}
          onMore={lo < hi ? () => onChange([lo + 1, hi]) : undefined}
        />
        <Stepper
          label={t('To')}
          text={format(hi)}
          onLess={hi > lo ? () => onChange([lo, hi - 1]) : undefined}
          onMore={hi < max ? () => onChange([lo, hi + 1]) : undefined}
        />
      </View>
    </View>
  );
}

function Stepper({
  label,
  text,
  onLess,
  onMore,
}: {
  label: string;
  text: string;
  onLess?: () => void;
  onMore?: () => void;
}) {
  const t = useT();
  return (
    <View style={s.stepper}>
      <Pressable
        onPress={onLess}
        disabled={!onLess}
        accessibilityRole="button"
        accessibilityLabel={`${t('Fewer')}: ${label}`}
        style={({ pressed }) => [s.btn, !onLess && { opacity: 0.35 }, pressed && { opacity: 0.6 }]}
      >
        <Ionicons name="remove" size={20} color={colors.primary} />
      </Pressable>
      <View style={{ flex: 1, alignItems: 'center' }}>
        <Text style={s.small}>{label}</Text>
        <Text style={s.value} accessibilityLabel={`${label}: ${text}`}>
          {text}
        </Text>
      </View>
      <Pressable
        onPress={onMore}
        disabled={!onMore}
        accessibilityRole="button"
        accessibilityLabel={`${t('More')}: ${label}`}
        style={({ pressed }) => [s.btn, !onMore && { opacity: 0.35 }, pressed && { opacity: 0.6 }]}
      >
        <Ionicons name="add" size={20} color={colors.primary} />
      </Pressable>
    </View>
  );
}

const s = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: space(3), minHeight: 44 },
  label: { fontSize: 14, fontWeight: '600', color: colors.text },
  any: { fontSize: 14, color: colors.muted, marginTop: 2 },
  link: { minHeight: 44, justifyContent: 'center', paddingHorizontal: space(2) },
  linkText: { color: colors.primary, fontWeight: '700', fontSize: 14 },
  stepper: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 12,
    backgroundColor: colors.surface,
  },
  btn: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  small: { fontSize: 11, color: colors.muted },
  value: { fontSize: 16, fontWeight: '700', color: colors.text },
});
