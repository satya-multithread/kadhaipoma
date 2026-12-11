import { Ionicons } from '@expo/vector-icons';
import React, { useState } from 'react';
import { Modal, Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { colors, fonts, radius, space } from '@/constants/theme';
import { useT } from '@/state/language';
import type { MatchSort } from '@/types/domain';
import type { IconName } from './ui';

interface SortChoice {
  value: MatchSort;
  title: string;
  /** What the order means, in words. */
  hint: string;
  icon: IconName;
}

/** The Sort sheet's choices. "Best match" means porutham first only for families who follow astrology. */
export function sortChoices(astrology: boolean): SortChoice[] {
  return [
    {
      value: 'best',
      title: 'Best match',
      hint: astrology ? 'Best porutham first, then most in common' : 'Most in common first',
      icon: 'sparkles-outline',
    },
    { value: 'newest', title: 'Newest', hint: 'Recently joined first', icon: 'time-outline' },
    { value: 'nearest', title: 'Nearest', hint: 'Your town first', icon: 'location-outline' },
    { value: 'age', title: 'Age', hint: 'Youngest first', icon: 'calendar-outline' },
  ];
}

interface SortFilterBarProps {
  sort: MatchSort;
  onSort: (sort: MatchSort) => void;
  astrology: boolean;
  /** How many filters are on, shown under "Filter". */
  filtersOn: number;
  onOpenFilters: () => void;
}

/**
 * The light bar at the bottom of Matches, just above the tab bar: Sort (with the current order underneath) and
 * Filter (with how many are on). Sort opens a small sheet; Filter opens every filter on one page.
 */
export function SortFilterBar({ sort, onSort, astrology, filtersOn, onOpenFilters }: SortFilterBarProps) {
  const t = useT();
  const [open, setOpen] = useState(false);
  const insets = useSafeAreaInsets();
  const choices = sortChoices(astrology);
  const current = choices.find((c) => c.value === sort) ?? choices[0];

  return (
    <View style={s.bar}>
      <Half
        icon="swap-vertical"
        title={t('Sort')}
        detail={t(current.title)}
        label={`${t('Sort')}: ${t(current.title)}`}
        onPress={() => setOpen(true)}
      />
      <View style={s.divider} />
      <Half
        icon="options-outline"
        title={t('Filter')}
        detail={filtersOn > 0 ? t('{n} applied', { n: filtersOn }) : t('None applied')}
        label={filtersOn > 0 ? t('All filters, {n} on', { n: filtersOn }) : t('All filters')}
        onPress={onOpenFilters}
        on={filtersOn > 0}
      />

      <Modal visible={open} transparent animationType="slide" onRequestClose={() => setOpen(false)}>
        <Pressable style={s.backdrop} onPress={() => setOpen(false)} accessibilityLabel={t('Close')} />
        <View style={[s.sheet, { paddingBottom: insets.bottom + space(4) }]}>
          <View style={s.handle} />
          <Text style={s.sheetTitle} accessibilityRole="header">
            {t('Sort by')}
          </Text>
          <View accessibilityRole="radiogroup">
            {choices.map((c) => {
              const on = c.value === sort;
              return (
                <Pressable
                  key={c.value}
                  onPress={() => {
                    onSort(c.value);
                    setOpen(false);
                  }}
                  accessibilityRole="radio"
                  accessibilityState={{ checked: on }}
                  accessibilityLabel={`${t(c.title)}. ${t(c.hint)}`}
                  style={({ pressed }) => [s.row, pressed && { opacity: 0.7 }]}
                >
                  <Ionicons name={c.icon} size={20} color={on ? colors.primary : colors.muted} />
                  <View style={{ flex: 1, gap: 2 }}>
                    <Text style={[s.rowTitle, on && { color: colors.primary }]}>{t(c.title)}</Text>
                    <Text style={s.rowHint}>{t(c.hint)}</Text>
                  </View>
                  <Ionicons
                    name={on ? 'radio-button-on' : 'radio-button-off'}
                    size={22}
                    color={on ? colors.primary : colors.faint}
                  />
                </Pressable>
              );
            })}
          </View>
        </View>
      </Modal>
    </View>
  );
}

function Half({
  icon,
  title,
  detail,
  label,
  onPress,
  on,
}: {
  icon: IconName;
  title: string;
  detail: string;
  label: string;
  onPress: () => void;
  on?: boolean;
}) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={label}
      style={({ pressed }) => [s.half, pressed && { opacity: 0.7 }]}
    >
      <Ionicons name={icon} size={20} color={colors.text} />
      <View style={{ flexShrink: 1 }}>
        <Text style={s.halfTitle} numberOfLines={1}>
          {title}
        </Text>
        <Text style={[s.halfDetail, on && { color: colors.primary }]} numberOfLines={1}>
          {detail}
        </Text>
      </View>
    </Pressable>
  );
}

const s = StyleSheet.create({
  bar: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.surface,
    borderTopWidth: 1,
    borderTopColor: colors.border,
  },
  half: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: space(2.5),
    minHeight: 56,
    paddingHorizontal: space(3),
  },
  divider: { width: 1, height: 28, backgroundColor: colors.border },
  halfTitle: { fontFamily: fonts.semibold, fontSize: 14, color: colors.text },
  halfDetail: { fontSize: 13, color: colors.muted },
  backdrop: { flex: 1, backgroundColor: 'rgba(37,22,26,0.35)' },
  sheet: {
    backgroundColor: colors.surface,
    borderTopLeftRadius: radius.lg,
    borderTopRightRadius: radius.lg,
    paddingHorizontal: space(5),
    paddingTop: space(3),
    gap: space(2),
  },
  handle: {
    alignSelf: 'center',
    width: 40,
    height: 4,
    borderRadius: 2,
    backgroundColor: colors.border,
    marginBottom: space(2),
  },
  sheetTitle: { fontFamily: fonts.semibold, fontSize: 16, color: colors.text, marginBottom: space(1) },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space(4),
    minHeight: 60,
    paddingVertical: space(3),
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  rowTitle: { fontFamily: fonts.semibold, fontSize: 15, color: colors.text },
  rowHint: { fontSize: 14, color: colors.muted },
});
