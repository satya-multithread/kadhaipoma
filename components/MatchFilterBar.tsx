import { Ionicons } from '@expo/vector-icons';
import React, { useState } from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { colors, radius, space } from '@/constants/theme';
import { AGE_BANDS, HEIGHT_BANDS, PORUTHAM_OPTIONS, type FilterOptions, heightRangeLabel, parseHeightRange } from '@/services/discovery';
import { DIET, FAMILY_STATUS, MARITAL } from '@/services/onboardingScript';
import { NO_FILTERS, type MatchFilters, type MatchSort } from '@/types/domain';
import { RangeSlider } from './RangeSlider';
import { sortChoices } from './SortFilterBar';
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
    case 'familyStatus':
      next.familyStatus = value as MatchFilters['familyStatus'];
      break;
    default:
      next[key] = value;
  }
  return next;
}

export const activeCount = (f: MatchFilters) => (Object.keys(f) as FilterKey[]).filter((k) => f[k] != null).length;

interface MatchFilterBarProps {
  filters: MatchFilters;
  options: FilterOptions;
  onChange: (next: MatchFilters) => void;
  /** False when the viewer turned horoscope matching off: no Horoscope filters at all. */
  astrology?: boolean;
  /** The profile's saved caste preference in words ("Caste no bar", or the castes), shown under Community. */
  savedCaste?: string;
  /** The full search page, opened from the search bar at the top of Matches (`MatchSearchBar`). */
  allOpen: boolean;
  onAllOpenChange: (open: boolean) => void;
  sort: MatchSort;
  onSort: (sort: MatchSort) => void;
}

/**
 * The quick filter chips at the top of the matches feed: age, community, location, star/rasi and horoscope match,
 * like standard matrimony apps. Tapping a chip opens a small sheet with that filter's choices; "Filter" in the bar at
 * the bottom opens every filter at once, grouped, on one page. Both edit the same filters.
 */
export function MatchFilterBar({
  filters,
  options,
  onChange,
  astrology = true,
  savedCaste,
  allOpen,
  onAllOpenChange: setAllOpen,
  sort,
  onSort,
}: MatchFilterBarProps) {
  const [open, setOpen] = useState<FilterKey | null>(null);
  const t = useT();
  const plain = (xs: string[]): Choice[] => xs.map((x) => ({ value: x, label: x }));

  const allDefs: FilterDef[] = [
    { key: 'age', title: 'Age', question: 'Which age range?', choices: AGE_BANDS, group: 'Basics', chip: true },
    {
      key: 'height',
      title: 'Height',
      question: 'Which height?',
      // The recommended range around their own height shows first while it's set.
      choices: [
        ...(parseHeightRange(filters.height) ? [{ value: String(filters.height), label: heightRangeLabel(String(filters.height)) }] : []),
        ...HEIGHT_BANDS,
      ],
      group: 'Basics',
    },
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
      key: 'familyStatus',
      title: 'Family status',
      question: 'Which family status?',
      choices: Object.entries(FAMILY_STATUS).map(([value, v]) => ({ value, label: v.en })),
      group: 'Family & faith',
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
  for (const d of allDefs) {
    const v = filters[d.key];
    if (v != null && !d.choices.some((c) => c.value === String(v))) d.choices = [{ value: String(v), label: String(v) }, ...d.choices];
  }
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
        <SearchPage
          defs={defs}
          filters={filters}
          sort={sort}
          astrology={astrology}
          onClose={() => setAllOpen(false)}
          onApply={(next, nextSort) => {
            onChange(next);
            onSort(nextSort);
            setAllOpen(false);
          }}
        />
      )}
    </View>
  );
}

interface SearchPageProps {
  defs: FilterDef[];
  filters: MatchFilters;
  sort: MatchSort;
  astrology: boolean;
  onClose: () => void;
  onApply: (next: MatchFilters, sort: MatchSort) => void;
}

const AGE_MIN = 18;
const AGE_MAX = 60;
const CM_MIN = 135; // 4 ft 5 in
const CM_MAX = 213; // 7 ft 0 in
const HEIGHT_BAND_CM: Record<string, [number, number]> = {
  'under-5ft': [CM_MIN, 151],
  '5ft-5ft5': [152, 167],
  '5ft6-5ft11': [168, 182],
  '6ft+': [183, CM_MAX],
};
const AGE_BAND_YEARS: Record<string, [number, number]> = { '36+': [36, AGE_MAX] };
const ftIn = (cm: number) => {
  const inches = Math.round(cm / 2.54);
  return `${Math.floor(inches / 12)}′ ${inches % 12}″`;
};

/**
 * "Personalize your search" (founder, 2026-12-11, from the study app): every filter on one full page, opened from
 * the search bar on Matches. Age and height are a line with two dots to drag; the rest are rows that open their
 * choices. Sort sits at the top. Nothing changes until "Search now"; "Reset" empties the draft.
 */
function SearchPage({ defs, filters, sort, astrology, onClose, onApply }: SearchPageProps) {
  const t = useT();
  const insets = useSafeAreaInsets();
  const [draft, setDraft] = useState<MatchFilters>(filters);
  const [draftSort, setDraftSort] = useState<MatchSort>(sort);
  const [picking, setPicking] = useState<FilterKey | 'sort' | null>(null);
  const n = activeCount(draft);

  const ages = parseHeightRange(draft.age) ?? (draft.age ? AGE_BAND_YEARS[draft.age] : null) ?? [AGE_MIN, AGE_MAX];
  const heights = parseHeightRange(draft.height) ?? (draft.height ? HEIGHT_BAND_CM[draft.height] : null) ?? [CM_MIN, CM_MAX];
  const setAge = (lo: number, hi: number) =>
    setDraft((d) => ({ ...d, age: lo <= AGE_MIN && hi >= AGE_MAX ? null : (`${lo}-${hi}` as MatchFilters['age']) }));
  const setHeight = (lo: number, hi: number) =>
    setDraft((d) => ({ ...d, height: lo <= CM_MIN && hi >= CM_MAX ? null : (`${lo}-${hi}` as MatchFilters['height']) }));

  const sorts = sortChoices(astrology);
  // Religion only shows once there's more than one to choose from (Hindu only for now).
  const rows = defs.filter(
    (d) => d.key !== 'age' && d.key !== 'height' && d.choices.length > (d.key === 'religion' ? 1 : 0),
  );
  const pickDef = rows.find((d) => d.key === picking) ?? null;
  const valueOf = (d: FilterDef) => {
    const v = draft[d.key];
    if (v == null) return t('Doesn’t matter');
    const c = d.choices.find((x) => x.value === String(v));
    return c ? (c.rasi ? c.label : t(c.label)) : String(v);
  };

  return (
    <Modal visible animationType="slide" onRequestClose={onClose} presentationStyle="fullScreen">
      <View style={{ flex: 1, backgroundColor: colors.bg, paddingTop: insets.top }}>
        <View style={s.pageHeader}>
          <Pressable onPress={onClose} accessibilityRole="button" accessibilityLabel={t('Back')} hitSlop={8} style={s.closeBtn}>
            <Ionicons name="arrow-back" size={24} color={colors.text} />
          </Pressable>
          <Text style={[styles.title, { flex: 1 }]}>{t('Personalize your search')}</Text>
          <Pressable onPress={() => setDraft(NO_FILTERS)} disabled={n === 0} accessibilityRole="button" hitSlop={8}>
            <Text style={[s.reset, n === 0 && { color: colors.faint }]}>{t('Reset')}</Text>
          </Pressable>
        </View>
        <ScrollView contentContainerStyle={{ paddingHorizontal: space(5), paddingBottom: space(8) }}>
          <SelectRow
            label={t('Sort by')}
            value={t(sorts.find((c) => c.value === draftSort)?.title ?? 'Best match')}
            onPress={() => setPicking('sort')}
          />

          <Text style={s.section}>{t('Basics')}</Text>
          <View style={s.rangeBlock}>
            <View style={s.rangeHead}>
              <Text style={s.rowLabel}>{t('Age')}</Text>
              <Text style={s.rangeValue}>
                {draft.age == null ? t('Doesn’t matter') : t('{lo} to {hi} years', { lo: ages[0], hi: ages[1] })}
              </Text>
            </View>
            <RangeSlider
              min={AGE_MIN}
              max={AGE_MAX}
              low={ages[0]}
              high={ages[1]}
              onChange={setAge}
              labels={[t('Youngest age'), t('Oldest age')]}
            />
          </View>
          <View style={s.rangeBlock}>
            <View style={s.rangeHead}>
              <Text style={s.rowLabel}>{t('Height')}</Text>
              <Text style={s.rangeValue}>
                {draft.height == null ? t('Doesn’t matter') : `${ftIn(heights[0])} – ${ftIn(heights[1])}`}
              </Text>
            </View>
            <RangeSlider
              min={CM_MIN}
              max={CM_MAX}
              low={heights[0]}
              high={heights[1]}
              onChange={setHeight}
              labels={[t('Shortest height'), t('Tallest height')]}
            />
          </View>

          {GROUPS.filter((g) => rows.some((d) => d.group === g)).map((g) => (
            <View key={g}>
              {g !== 'Basics' ? <Text style={s.section}>{t(g)}</Text> : null}
              {rows
                .filter((d) => d.group === g)
                .map((d) => (
                  <SelectRow key={d.key} label={t(d.title)} value={valueOf(d)} on={draft[d.key] != null} onPress={() => setPicking(d.key)} />
                ))}
            </View>
          ))}
        </ScrollView>
        <View style={[s.allFooter, { paddingBottom: Math.max(insets.bottom, space(4)) }]}>
          <Button title={t('Search now')} icon="search" onPress={() => onApply(draft, draftSort)} style={{ flex: 1 }} />
        </View>
      </View>

      {/* The choices for one row, as a sheet over the page. */}
      <Modal visible={picking != null} transparent animationType="slide" onRequestClose={() => setPicking(null)}>
        <Pressable style={s.backdrop} onPress={() => setPicking(null)} accessibilityLabel={t('Close')} />
        <View style={[s.sheet, { maxHeight: '75%' }]}>
          <View style={s.handle} />
          <Text style={styles.title}>{picking === 'sort' ? t('Sort by') : pickDef ? t(pickDef.question) : ''}</Text>
          <ScrollView contentContainerStyle={{ flexDirection: 'row', flexWrap: 'wrap', gap: space(2), paddingTop: space(4), paddingBottom: space(2) }}>
            {picking === 'sort'
              ? sorts.map((c) => (
                  <Chip
                    key={c.value}
                    label={t(c.title)}
                    selected={draftSort === c.value}
                    onPress={() => {
                      setDraftSort(c.value);
                      setPicking(null);
                    }}
                  />
                ))
              : pickDef && (
                  <>
                    <Chip
                      label={t('Doesn’t matter')}
                      selected={draft[pickDef.key] == null}
                      onPress={() => {
                        setDraft(withFilter(draft, pickDef.key, null));
                        setPicking(null);
                      }}
                    />
                    {pickDef.choices.map((c) => (
                      <Chip
                        key={c.value}
                        label={c.rasi ? c.label : t(c.label)}
                        rasiName={c.rasi ? c.value : undefined}
                        selected={String(draft[pickDef.key]) === c.value}
                        onPress={() => {
                          setDraft(withFilter(draft, pickDef.key, c.value));
                          setPicking(null);
                        }}
                      />
                    ))}
                  </>
                )}
          </ScrollView>
          {pickDef?.note ? <Text style={[styles.muted, { fontSize: 13 }]}>{pickDef.note}</Text> : null}
        </View>
      </Modal>
    </Modal>
  );
}

function SelectRow({ label, value, on, onPress }: { label: string; value: string; on?: boolean; onPress: () => void }) {
  return (
    <Pressable onPress={onPress} accessibilityRole="button" accessibilityLabel={`${label}: ${value}`} style={({ pressed }) => [s.selectRow, pressed && { opacity: 0.7 }]}>
      <View style={{ flex: 1, gap: 2 }}>
        <Text style={s.rowLabel}>{label}</Text>
        <Text style={[s.rowValue, on && { color: colors.primary, fontWeight: '700' }]} numberOfLines={1}>
          {value}
        </Text>
      </View>
      <Ionicons name="chevron-down" size={18} color={colors.muted} />
    </Pressable>
  );
}

/** The search bar at the top of Matches: opens the full search page. Shows how many filters are on. */
export function MatchSearchBar({ filtersOn, onPress }: { filtersOn: number; onPress: () => void }) {
  const t = useT();
  return (
    <Pressable onPress={onPress} accessibilityRole="search" accessibilityLabel={t('Search matches')} style={({ pressed }) => [s.searchBar, pressed && { opacity: 0.85 }]}>
      <Ionicons name="search" size={18} color={colors.muted} />
      <Text style={s.searchText} numberOfLines={1}>
        {t('Search matches')}
      </Text>
      {filtersOn > 0 ? (
        <View style={s.searchBadge}>
          <Ionicons name="options" size={14} color="#fff" />
          <Text style={s.searchBadgeText}>{filtersOn}</Text>
        </View>
      ) : (
        <Ionicons name="options-outline" size={20} color={colors.primary} />
      )}
    </Pressable>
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
  pageHeader: { flexDirection: 'row', alignItems: 'center', gap: space(2), paddingHorizontal: space(4), paddingVertical: space(3), borderBottomWidth: 1, borderBottomColor: colors.border, backgroundColor: colors.surface },
  reset: { color: colors.primary, fontWeight: '700', fontSize: 14 },
  section: { fontSize: 15, fontWeight: '800', color: colors.text, marginTop: space(7), marginBottom: space(1) },
  rangeBlock: { paddingVertical: space(3), borderBottomWidth: 1, borderBottomColor: colors.border, gap: space(1) },
  rangeHead: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline' },
  rangeValue: { fontSize: 14, fontWeight: '700', color: colors.text },
  selectRow: { flexDirection: 'row', alignItems: 'center', gap: space(3), paddingVertical: space(3.5), borderBottomWidth: 1, borderBottomColor: colors.border },
  rowLabel: { fontSize: 13, color: colors.muted },
  rowValue: { fontSize: 15, color: colors.text },
  searchBar: { flexDirection: 'row', alignItems: 'center', gap: space(2.5), minHeight: 46, paddingHorizontal: space(4), borderRadius: radius.pill, backgroundColor: '#F3EFEC', marginTop: space(3) },
  searchText: { flex: 1, fontSize: 14, color: colors.muted },
  searchBadge: { flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: space(2.5), height: 26, borderRadius: 13, backgroundColor: colors.primary },
  searchBadgeText: { color: '#fff', fontWeight: '700', fontSize: 13 },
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
  filterTitle: { fontSize: 15, fontWeight: '700', color: colors.text },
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
