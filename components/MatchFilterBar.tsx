import React, { useState } from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { colors, radius, space } from '@/constants/theme';
import { AGE_BANDS, PORUTHAM_OPTIONS, type FilterOptions } from '@/services/discovery';
import { NO_FILTERS, type MatchFilters } from '@/types/domain';
import { styles } from './ui';

type FilterKey = keyof MatchFilters;

interface Choice {
  value: string;
  label: string;
}

interface FilterDef {
  key: FilterKey;
  title: string;
  question: string;
  choices: Choice[];
}

interface MatchFilterBarProps {
  filters: MatchFilters;
  options: FilterOptions;
  onChange: (next: MatchFilters) => void;
}

/**
 * The filter row at the top of the matches feed: age, community, location, star/rasi and horoscope match, always
 * visible like standard matrimony apps. Tapping a chip opens a small sheet with that filter's choices.
 */
export function MatchFilterBar({ filters, options, onChange }: MatchFilterBarProps) {
  const [open, setOpen] = useState<FilterKey | null>(null);

  const defs: FilterDef[] = [
    { key: 'age', title: 'Age', question: 'Which age range?', choices: AGE_BANDS },
    {
      key: 'community',
      title: 'Community',
      question: 'Which community?',
      choices: options.communities.map((c) => ({ value: c, label: c })),
    },
    {
      key: 'city',
      title: 'Location',
      question: 'Which city?',
      choices: options.cities.map((c) => ({ value: c, label: c })),
    },
    {
      key: 'rasi',
      title: 'Star / Rasi',
      question: 'Which rasi?',
      choices: options.rasis.map((r) => ({ value: r, label: r })),
    },
    {
      key: 'minPorutham',
      title: 'Horoscope match',
      question: 'How many poruthams should match?',
      choices: PORUTHAM_OPTIONS.map((p) => ({ value: String(p.value), label: p.label })),
    },
  ];

  const active = defs.filter((d) => filters[d.key] != null).length;
  const openDef = defs.find((d) => d.key === open) ?? null;

  function labelFor(d: FilterDef) {
    const v = filters[d.key];
    if (v == null) return d.title;
    const choice = d.choices.find((c) => c.value === String(v));
    return d.key === 'minPorutham' ? `Porutham ${choice?.label ?? v}` : (choice?.label ?? String(v));
  }

  function choose(key: FilterKey, value: string | null) {
    const next: MatchFilters = { ...filters };
    if (key === 'minPorutham') next.minPorutham = value == null ? null : Number(value);
    else if (key === 'age') next.age = value as MatchFilters['age'];
    else next[key] = value;
    onChange(next);
    setOpen(null);
  }

  return (
    <View>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: space(2), paddingRight: space(4) }}>
        {active > 0 && (
          <Chip label={`Clear (${active})`} selected={false} onPress={() => onChange(NO_FILTERS)} subtle />
        )}
        {defs.map((d) => (
          <Chip key={d.key} label={`${labelFor(d)} ▾`} selected={filters[d.key] != null} onPress={() => setOpen(d.key)} />
        ))}
      </ScrollView>

      <Modal visible={openDef != null} transparent animationType="slide" onRequestClose={() => setOpen(null)}>
        <Pressable style={s.backdrop} onPress={() => setOpen(null)} accessibilityLabel="Close filter" />
        {openDef && (
          <View style={s.sheet}>
            <Text style={styles.h2}>{openDef.question}</Text>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space(2), marginTop: space(4) }}>
              <Chip label="Any" selected={filters[openDef.key] == null} onPress={() => choose(openDef.key, null)} />
              {openDef.choices.map((c) => (
                <Chip
                  key={c.value}
                  label={c.label}
                  selected={String(filters[openDef.key]) === c.value}
                  onPress={() => choose(openDef.key, c.value)}
                />
              ))}
            </View>
            {openDef.key === 'minPorutham' && (
              <Text style={[styles.muted, { marginTop: space(4), fontSize: 13 }]}>
                Porutham is worked out from both horoscopes’ birth stars. 8 or more out of 10 is usually seen as a good match.
              </Text>
            )}
          </View>
        )}
      </Modal>
    </View>
  );
}

interface ChipProps {
  label: string;
  selected: boolean;
  onPress: () => void;
  subtle?: boolean;
}

function Chip({ label, selected, onPress, subtle }: ChipProps) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityState={{ selected }}
      style={({ pressed }) => [s.chip, selected && s.chipOn, subtle && s.chipSubtle, pressed && { opacity: 0.75 }]}
    >
      <Text style={[s.chipText, selected && { color: '#fff' }, subtle && { color: colors.primary }]}>{label}</Text>
    </Pressable>
  );
}

const s = StyleSheet.create({
  chip: {
    paddingHorizontal: space(3.5),
    paddingVertical: space(2),
    borderRadius: 999,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
  },
  chipOn: { backgroundColor: colors.primary, borderColor: colors.primary },
  chipSubtle: { borderColor: colors.primary, backgroundColor: 'transparent' },
  chipText: { fontSize: 14, fontWeight: '600', color: colors.text },
  backdrop: { flex: 1, backgroundColor: 'rgba(0,0,0,0.3)' },
  sheet: {
    backgroundColor: colors.bg,
    padding: space(5),
    paddingBottom: space(10),
    borderTopLeftRadius: radius.lg,
    borderTopRightRadius: radius.lg,
  },
});
