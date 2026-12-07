import { Ionicons } from '@expo/vector-icons';
import React, { useState } from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { colors, radius, space } from '@/constants/theme';
import { AGE_BANDS, HEIGHT_BANDS, PORUTHAM_OPTIONS, type FilterOptions } from '@/services/discovery';
import { DIET, MARITAL } from '@/services/onboardingScript';
import { NO_FILTERS, type MatchFilters } from '@/types/domain';
import { AstroIcon } from './AstroIcon';
import { Button, styles } from './ui';
import { useT } from '@/state/language';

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
  /** Heading it sits under in the all-filters panel. */
  group: FilterGroup;
  /** Also shown as a chip in the row above the feed. */
  chip?: boolean;
  /** A small line under the choices (e.g. the saved caste preference). */
  note?: string;
}

type FilterGroup = 'Basics' | 'Family & faith' | 'Place & lifestyle' | 'Horoscope';
const GROUPS: FilterGroup[] = ['Basics', 'Family & faith', 'Place & lifestyle', 'Horoscope'];

const fromRecord = (rec: Record<string, string>): Choice[] =>
  Object.entries(rec).map(([value, label]) => ({ value, label }));

/** Sets one filter to a chip's value (or clears it), keeping each field's type. */
function withFilter(filters: MatchFilters, key: FilterKey, value: string | null): MatchFilters {
  const next: MatchFilters = { ...filters };
  switch (key) {
    case 'minPorutham':
      next.minPorutham = value == null ? null : Number(value);
      break;
    case 'age':
      next.age = value as MatchFilters['age'];
      break;
    case 'height':
      next.height = value as MatchFilters['height'];
      break;
    case 'maritalStatus':
      next.maritalStatus = value as MatchFilters['maritalStatus'];
      break;
    case 'diet':
      next.diet = value as MatchFilters['diet'];
      break;
    default:
      next[key] = value;
  }
  return next;
}

const activeCount = (f: MatchFilters) => (Object.keys(f) as FilterKey[]).filter((k) => f[k] != null).length;

interface MatchFilterBarProps {
  filters: MatchFilters;
  options: FilterOptions;
  onChange: (next: MatchFilters) => void;
  /** False when the viewer turned horoscope matching off: no Horoscope filters at all. */
  astrology?: boolean;
  /** The profile's saved caste preference in words ("Caste no bar", or the castes), shown under Community. */
  savedCaste?: string;
}

/**
 * The filter row at the top of the matches feed: age, community, location, star/rasi and horoscope match, always
 * visible like standard matrimony apps. Tapping a chip opens a small sheet with that filter's choices; the filter
 * icon at the start opens every filter at once, grouped, on one page. Both edit the same filters.
 */
export function MatchFilterBar({ filters, options, onChange, astrology = true, savedCaste }: MatchFilterBarProps) {
  const [open, setOpen] = useState<FilterKey | null>(null);
  const [allOpen, setAllOpen] = useState(false);
  const t = useT();
  const plain = (xs: string[]): Choice[] => xs.map((x) => ({ value: x, label: x }));

  const allDefs: FilterDef[] = [
    { key: 'age', title: 'Age', question: 'Which age range?', choices: AGE_BANDS, group: 'Basics', chip: true },
    { key: 'height', title: 'Height', question: 'Which height?', choices: HEIGHT_BANDS, group: 'Basics' },
    {
      key: 'maritalStatus',
      title: 'Marital status',
      question: 'Marital status?',
      choices: fromRecord(MARITAL),
      group: 'Basics',
    },
    {
      key: 'religion',
      title: 'Religion',
      question: 'Which religion?',
      choices: plain(options.religions),
      group: 'Family & faith',
    },
    {
      key: 'community',
      title: 'Community',
      question: 'Which community?',
      choices: plain(options.communities),
      group: 'Family & faith',
      chip: true,
      // The filter only narrows this view; the saved preference (applied both ways) changes in Settings.
      note: savedCaste ? t('Your saved choice: {choice} · change in Settings', { choice: savedCaste }) : undefined,
    },
    {
      key: 'motherTongue',
      title: 'Mother tongue',
      question: 'Which mother tongue?',
      choices: plain(options.motherTongues),
      group: 'Family & faith',
    },
    {
      key: 'language',
      title: 'Speaks',
      question: 'Which language should they speak?',
      choices: plain(options.languages),
      group: 'Family & faith',
    },
    {
      key: 'city',
      title: 'Location',
      question: 'Which city?',
      choices: plain(options.cities),
      group: 'Place & lifestyle',
      chip: true,
    },
    {
      key: 'diet',
      title: 'Food',
      question: 'Which food habit?',
      choices: fromRecord(DIET),
      group: 'Place & lifestyle',
    },
    {
      key: 'minPorutham',
      title: 'Horoscope match',
      question: 'How many poruthams should match?',
      choices: PORUTHAM_OPTIONS.map((p) => ({ value: String(p.value), label: p.label })),
      group: 'Horoscope',
      chip: true,
    },
    {
      key: 'rasi',
      title: 'Star / Rasi',
      question: 'Which rasi?',
      choices: options.rasis.map((r) => ({ value: r, label: r, rasi: true })),
      group: 'Horoscope',
      chip: true,
    },
  ];
  const defs = astrology ? allDefs : allDefs.filter((d) => d.group !== 'Horoscope');
  // Chips keep the order people know from other apps: age, community, location, star, porutham.
  const chipOrder: FilterKey[] = ['age', 'community', 'city', 'rasi', 'minPorutham'];
  const chipDefs = chipOrder.map((k) => defs.find((d) => d.key === k)).filter((d): d is FilterDef => !!d?.chip);

  const active = activeCount(filters);
  const openDef = defs.find((d) => d.key === open) ?? null;

  function labelFor(d: FilterDef) {
    const v = filters[d.key];
    if (v == null) return t(d.title);
    const choice = d.choices.find((c) => c.value === String(v));
    return d.key === 'minPorutham' ? `${t('Porutham')} ${choice?.label ?? v}` : t(choice?.label ?? String(v));
  }

  function choose(key: FilterKey, value: string | null) {
    onChange(withFilter(filters, key, value));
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
        <Pressable
          onPress={() => setAllOpen(true)}
          accessibilityRole="button"
          accessibilityLabel={active > 0 ? t('All filters, {n} on', { n: active }) : t('All filters')}
          style={({ pressed }) => [s.lead, active > 0 && s.leadOn, pressed && { opacity: 0.75 }]}
        >
          <Ionicons name="options-outline" size={20} color={active > 0 ? '#fff' : colors.text} />
          {active > 0 && (
            <View style={s.badge}>
              <Text style={s.badgeText}>{active}</Text>
            </View>
          )}
        </Pressable>
        {active > 0 && (
          <Chip label={t('Clear')} icon="close" selected={false} onPress={() => onChange(NO_FILTERS)} subtle />
        )}
        {chipDefs.map((d) => (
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
        <Pressable style={s.backdrop} onPress={() => setOpen(null)} accessibilityLabel={t('Close filter')} />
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
              <Text style={styles.title}>{t(openDef.question)}</Text>
              <Pressable
                onPress={() => setOpen(null)}
                accessibilityRole="button"
                accessibilityLabel={t('Close')}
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
              <Chip
                label={t('Any')}
                selected={filters[openDef.key] == null}
                onPress={() => choose(openDef.key, null)}
              />
              {openDef.choices.map((c) => (
                <Chip
                  key={c.value}
                  label={c.rasi ? c.label : t(c.label)}
                  rasiName={c.rasi ? c.value : undefined}
                  selected={String(filters[openDef.key]) === c.value}
                  onPress={() => choose(openDef.key, c.value)}
                />
              ))}
            </View>
            {openDef.note ? <Text style={[styles.muted, { marginTop: space(4), fontSize: 13 }]}>{openDef.note}</Text> : null}
            {openDef.key === 'minPorutham' && (
              <Text style={[styles.muted, { marginTop: space(4), fontSize: 13 }]}>
                {t('Porutham is worked out from both horoscopes’ birth stars, out of 10.')}
              </Text>
            )}
          </View>
        )}
      </Modal>

      {/* Mounted only while open, so it starts from the live filters every time. */}
      {allOpen && (
        <AllFiltersSheet
          defs={defs}
          filters={filters}
          onClose={() => setAllOpen(false)}
          onApply={(next) => {
            onChange(next);
            setAllOpen(false);
          }}
        />
      )}
    </View>
  );
}

interface AllFiltersSheetProps {
  defs: FilterDef[];
  filters: MatchFilters;
  onClose: () => void;
  onApply: (next: MatchFilters) => void;
}

/**
 * Every filter on one page, under a few headings. Choices are kept as a draft until "Show matches", so people can
 * pick several at once; "Clear all" empties the draft. Opened from the filter icon at the start of the chip row.
 */
function AllFiltersSheet({ defs, filters, onClose, onApply }: AllFiltersSheetProps) {
  const t = useT();
  const insets = useSafeAreaInsets();
  const [draft, setDraft] = useState<MatchFilters>(filters);
  const n = activeCount(draft);

  return (
    <Modal visible animationType="slide" onRequestClose={onClose} presentationStyle="pageSheet">
      <View style={{ flex: 1, backgroundColor: colors.bg, paddingTop: insets.top > 0 ? 0 : space(2) }}>
        <View style={s.allHeader}>
          <Text style={styles.title}>{t('All filters')}</Text>
          <Pressable onPress={onClose} accessibilityRole="button" accessibilityLabel={t('Close')} style={s.closeBtn}>
            <Ionicons name="close" size={24} color={colors.text} />
          </Pressable>
        </View>
        <ScrollView contentContainerStyle={{ padding: space(5), paddingTop: space(2), gap: space(6) }}>
          {GROUPS.filter((g) => defs.some((d) => d.group === g)).map((g) => (
            <View key={g} style={{ gap: space(4) }}>
              <Text style={s.groupTitle}>{t(g)}</Text>
              {defs
                .filter((d) => d.group === g && d.choices.length > 0)
                .map((d) => (
                  <View key={d.key} style={{ gap: space(2) }}>
                    <Text style={s.filterTitle}>{t(d.title)}</Text>
                    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space(2) }}>
                      <Chip
                        label={t('Any')}
                        selected={draft[d.key] == null}
                        onPress={() => setDraft(withFilter(draft, d.key, null))}
                      />
                      {d.choices.map((c) => (
                        <Chip
                          key={c.value}
                          label={c.rasi ? c.label : t(c.label)}
                          rasiName={c.rasi ? c.value : undefined}
                          selected={String(draft[d.key]) === c.value}
                          onPress={() => setDraft(withFilter(draft, d.key, c.value))}
                        />
                      ))}
                    </View>
                    {d.note ? <Text style={[styles.muted, { fontSize: 13 }]}>{d.note}</Text> : null}
                  </View>
                ))}
            </View>
          ))}
        </ScrollView>
        <View style={[s.allFooter, { paddingBottom: Math.max(insets.bottom, space(4)) }]}>
          <Button
            title={n > 0 ? t('Clear all ({n})', { n }) : t('Clear all')}
            variant="secondary"
            disabled={n === 0}
            onPress={() => setDraft(NO_FILTERS)}
            style={{ flex: 1 }}
          />
          <Button title={t('Show matches')} onPress={() => onApply(draft)} style={{ flex: 1.4 }} />
        </View>
      </View>
    </Modal>
  );
}

interface ChipProps {
  label: string;
  selected: boolean;
  onPress: () => void;
  subtle?: boolean;
  chevron?: boolean;
  icon?: React.ComponentProps<typeof Ionicons>['name'];
  /** A rasi chip shows its icon (never a description of the symbol). */
  rasiName?: string;
}

function Chip({ label, selected, onPress, subtle, chevron, icon, rasiName }: ChipProps) {
  const fg = selected ? '#fff' : subtle ? colors.primary : colors.text;
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityState={{ selected }}
      style={({ pressed }) => [s.chip, selected && s.chipOn, subtle && s.chipSubtle, pressed && { opacity: 0.75 }]}
    >
      {icon && <Ionicons name={icon} size={14} color={fg} />}
      {rasiName && (
        <AstroIcon kind="rasi" name={rasiName} size={18} color={selected ? colors.gold : colors.accentInk} />
      )}
      <Text style={[s.chipText, { color: fg }]}>{label}</Text>
      {chevron && <Ionicons name="chevron-down" size={14} color={selected ? '#fff' : colors.muted} />}
    </Pressable>
  );
}

const s = StyleSheet.create({
  lead: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
  },
  leadOn: { backgroundColor: colors.primary, borderColor: colors.primary },
  badge: {
    position: 'absolute',
    top: -2,
    right: -2,
    minWidth: 18,
    height: 18,
    borderRadius: 9,
    paddingHorizontal: 4,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.gold,
  },
  badgeText: { fontSize: 11, fontWeight: '800', color: colors.primaryDark },
  allHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: space(5),
    paddingTop: space(4),
    paddingBottom: space(2),
  },
  closeBtn: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center', marginRight: -space(2) },
  groupTitle: {
    fontSize: 13,
    fontWeight: '800',
    letterSpacing: 0.8,
    textTransform: 'uppercase',
    color: colors.accentInk,
  },
  filterTitle: { fontSize: 16, fontWeight: '700', color: colors.text },
  allFooter: {
    flexDirection: 'row',
    gap: space(3),
    paddingHorizontal: space(5),
    paddingTop: space(3),
    borderTopWidth: 1,
    borderTopColor: colors.border,
    backgroundColor: colors.bg,
  },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space(1.5),
    minHeight: 44,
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
