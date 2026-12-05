import { Ionicons } from '@expo/vector-icons';
import React, { useState } from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { colors, radius, space } from '@/constants/theme';
import { AGE_BANDS, PORUTHAM_OPTIONS, type FilterOptions } from '@/services/discovery';
import { NO_FILTERS, type MatchFilters } from '@/types/domain';
import { AstroIcon } from './AstroIcon';
import { styles } from './ui';

type FilterKey = keyof MatchFilters;

interface Choice {
  value: string;
  label: string;
  /** A rasi shows its symbol beside the name. */
  rasi?: boolean;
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
    {
      key: 'age',
      title: 'Age',
      question: 'Which age range?',
      choices: AGE_BANDS,
    },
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
      choices: options.rasis.map((r) => ({ value: r, label: r, rasi: true })),
    },
    {
      key: 'minPorutham',
      title: 'Horoscope match',
      question: 'How many poruthams should match?',
      choices: PORUTHAM_OPTIONS.map((p) => ({
        value: String(p.value),
        label: p.label,
      })),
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
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        style={{ marginHorizontal: -space(4) }}
        contentContainerStyle={{ gap: space(2), paddingHorizontal: space(4) }}
      >
        {active > 0 ? (
          <Chip label={`Clear ${active}`} icon="close" selected={false} onPress={() => onChange(NO_FILTERS)} subtle />
        ) : (
          <View style={s.lead} accessibilityLabel="Filters">
            <Ionicons name="options-outline" size={18} color={colors.text} />
          </View>
        )}
        {defs.map((d) => (
          <Chip
            key={d.key}
            label={labelFor(d)}
            chevron
            selected={filters[d.key] != null}
            onPress={() => setOpen(d.key)}
          />
        ))}
      </ScrollView>

      <Modal visible={openDef != null} transparent animationType="slide" onRequestClose={() => setOpen(null)}>
        <Pressable style={s.backdrop} onPress={() => setOpen(null)} accessibilityLabel="Close filter" />
        {openDef && (
          <View style={s.sheet}>
            <View style={s.handle} />
            <View
              style={{
                flexDirection: 'row',
                alignItems: 'center',
                justifyContent: 'space-between',
              }}
            >
              <Text style={styles.title}>{openDef.question}</Text>
              <Pressable
                onPress={() => setOpen(null)}
                accessibilityRole="button"
                accessibilityLabel="Close"
                hitSlop={10}
              >
                <Ionicons name="close" size={22} color={colors.muted} />
              </Pressable>
            </View>
            <View
              style={{
                flexDirection: 'row',
                flexWrap: 'wrap',
                gap: space(2),
                marginTop: space(4),
              }}
            >
              <Chip label="Any" selected={filters[openDef.key] == null} onPress={() => choose(openDef.key, null)} />
              {openDef.choices.map((c) => (
                <Chip
                  key={c.value}
                  label={c.label}
                  rasi={c.rasi}
                  selected={String(filters[openDef.key]) === c.value}
                  onPress={() => choose(openDef.key, c.value)}
                />
              ))}
            </View>
            {openDef.key === 'minPorutham' && (
              <Text style={[styles.muted, { marginTop: space(4), fontSize: 13 }]}>
                Porutham is worked out from both horoscopes’ birth stars. 8 or more out of 10 is usually seen as a good
                match.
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
  chevron?: boolean;
  icon?: React.ComponentProps<typeof Ionicons>['name'];
  rasi?: boolean;
}

function Chip({ label, selected, onPress, subtle, chevron, icon, rasi }: ChipProps) {
  const fg = selected ? '#fff' : subtle ? colors.primary : colors.text;
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityState={{ selected }}
      style={({ pressed }) => [s.chip, selected && s.chipOn, subtle && s.chipSubtle, pressed && { opacity: 0.75 }]}
    >
      {icon && <Ionicons name={icon} size={14} color={fg} />}
      {rasi && <AstroIcon kind="rasi" name={label} size={18} color={selected ? colors.gold : colors.accentInk} />}
      <Text style={[s.chipText, { color: fg }]}>{label}</Text>
      {chevron && <Ionicons name="chevron-down" size={14} color={selected ? '#fff' : colors.muted} />}
    </Pressable>
  );
}

const s = StyleSheet.create({
  lead: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
  },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space(1.5),
    height: 40,
    paddingHorizontal: space(3.5),
    borderRadius: radius.pill,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
  },
  chipOn: { backgroundColor: colors.primary, borderColor: colors.primary },
  chipSubtle: {
    borderColor: colors.primary,
    backgroundColor: colors.primarySoft,
  },
  chipText: { fontSize: 14, fontWeight: '600', color: colors.text },
  backdrop: { flex: 1, backgroundColor: 'rgba(37,22,26,0.35)' },
  handle: {
    alignSelf: 'center',
    width: 40,
    height: 4,
    borderRadius: 2,
    backgroundColor: colors.border,
    marginBottom: space(4),
  },
  sheet: {
    backgroundColor: colors.bg,
    padding: space(5),
    paddingTop: space(3),
    paddingBottom: space(10),
    borderTopLeftRadius: radius.lg,
    borderTopRightRadius: radius.lg,
  },
});
