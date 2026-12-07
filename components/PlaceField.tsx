import { Ionicons } from '@expo/vector-icons';
import React, { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { colors, radius, space } from '@/constants/theme';
import { formatCoordinates, formatTimezone, placeLabel, searchPlaces } from '@/services/places';
import type { Place } from '@/types/domain';
import { useFormScroll } from './FormScroll';
import { styles } from './ui';
import { useT } from '@/state/language';

interface PlaceFieldProps {
  label: string;
  value: Place | null;
  onChange: (p: Place | null) => void;
}

/** At most this many suggestions, so the list fits between the field and the keyboard. */
const MAX_RESULTS = 5;

/**
 * Search box for a town or city. The family types, picks the right place from the list, and sees its latitude,
 * longitude and time zone to confirm it. Free text alone is never accepted: the horoscope depends on the exact place.
 */
export function PlaceField({ label, value, onChange }: PlaceFieldProps) {
  const [query, setQuery] = useState('');
  const [focused, setFocused] = useState(false);
  const t = useT();
  const box = useRef<React.ComponentRef<typeof View>>(null);
  const { bringToTop } = useFormScroll();
  /** The last finished search; results only count while they belong to what's in the box now. */
  const [found, setFound] = useState<{ query: string; places: Place[]; error: string | null } | null>(null);
  const q = query.trim();
  const searching = !value && q.length >= 2;
  const current = searching && found?.query === q ? found : null;
  const results = current?.places.slice(0, MAX_RESULTS) ?? null;
  const error = current?.error ?? null;
  const loading = searching && !current;

  useEffect(() => {
    if (!searching) return;
    const ctrl = new AbortController();
    const t = setTimeout(() => {
      searchPlaces(q, ctrl.signal)
        .then((places) => setFound({ query: q, places, error: null }))
        .catch((e: unknown) => {
          if (ctrl.signal.aborted) return;
          setFound({ query: q, places: [], error: e instanceof Error ? e.message : String(e) });
        });
    }, 350);
    return () => {
      clearTimeout(t);
      ctrl.abort();
    };
  }, [q, searching]);

  // While typing, keep the field at the top of the screen so the suggestions open in the space above the
  // keyboard, not behind it. Again when results arrive, after the keyboard's own scroll has settled.
  const hasResults = (results?.length ?? 0) > 0;
  useEffect(() => {
    if (!focused || value) return;
    const timer = setTimeout(() => bringToTop(box.current), 250);
    return () => clearTimeout(timer);
  }, [focused, hasResults, value, bringToTop]);

  if (value) {
    return (
      <View style={{ marginBottom: space(4) }}>
        <Text style={styles.label}>{label}</Text>
        <View style={s.chosen}>
          <View style={{ flexDirection: 'row', alignItems: 'flex-start', gap: space(2.5) }}>
            <Ionicons name="location" size={20} color={colors.primary} style={{ marginTop: 2 }} />
            <View style={{ flex: 1, gap: space(1) }}>
              <Text style={[styles.body, { fontWeight: '700' }]}>{placeLabel(value)}</Text>
              <Row icon="navigate-outline" text={formatCoordinates(value.latitude, value.longitude)} />
              <Row icon="time-outline" text={formatTimezone(value.timezone)} />
            </View>
          </View>
          <Pressable
            onPress={() => {
              onChange(null);
              setQuery(value.name);
            }}
            accessibilityRole="button"
            style={s.change}
          >
            <Text style={{ color: colors.primary, fontWeight: '700' }}>{t('Not right? Change place')}</Text>
          </Pressable>
        </View>
        <Text style={styles.hint}>{t('Please check this is the right town: the horoscope is worked out from it.')}</Text>
      </View>
    );
  }

  return (
    <View ref={box} collapsable={false} style={{ marginBottom: space(4) }}>
      <Text style={styles.label}>{label}</Text>
      <View style={[styles.input, s.search]}>
        <Ionicons name="search" size={18} color={colors.muted} />
        <TextInput
          value={query}
          onChangeText={setQuery}
          placeholder={t('Search town or city, e.g. Salem')}
          placeholderTextColor={colors.faint}
          autoCorrect={false}
          accessibilityLabel={`${label}: search`}
          style={s.searchInput}
          returnKeyType="search"
          onFocus={() => setFocused(true)}
          onBlur={() => setFocused(false)}
        />
        {loading && <ActivityIndicator size="small" color={colors.primary} />}
      </View>
      {error ? <Text style={[styles.hint, { color: colors.primary }]}>{error}</Text> : null}
      {results && results.length === 0 && !loading ? (
        <Text style={styles.hint}>{t('No town found with that name. Check the spelling, or try the nearest big town.')}</Text>
      ) : null}
      {results && results.length > 0 ? (
        <View style={s.list}>
          {results.map((p, i) => (
            <Pressable
              key={p.id}
              onPress={() => onChange(p)}
              accessibilityRole="button"
              accessibilityLabel={`${placeLabel(p)}`}
              style={({ pressed }) => [
                s.item,
                i > 0 && s.itemBorder,
                pressed && { backgroundColor: colors.primarySoft },
              ]}
            >
              <Ionicons name="location-outline" size={18} color={colors.muted} />
              <View style={{ flex: 1 }}>
                <Text style={[styles.body, { fontWeight: '600' }]}>{p.name}</Text>
                <Text style={[styles.muted, { fontSize: 13 }]} numberOfLines={1}>
                  {[p.region, p.country].filter(Boolean).join(', ')}
                </Text>
              </View>
            </Pressable>
          ))}
        </View>
      ) : (
        <Text style={styles.hint}>{t('Type the town, then pick it from the list.')}</Text>
      )}
      {/* Room below while searching, so the field can always scroll up to the top. */}
      {focused && <View style={{ height: 320 }} />}
    </View>
  );
}

function Row({ icon, text }: { icon: React.ComponentProps<typeof Ionicons>['name']; text: string }) {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: space(1.5) }}>
      <Ionicons name={icon} size={14} color={colors.muted} />
      <Text style={[styles.muted, { fontSize: 13 }]}>{text}</Text>
    </View>
  );
}

const s = StyleSheet.create({
  search: { flexDirection: 'row', alignItems: 'center', gap: space(2), paddingVertical: 0, minHeight: 52 },
  searchInput: { flex: 1, fontSize: 16, color: colors.text, paddingVertical: space(3) },
  list: {
    marginTop: space(2),
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.sm,
    backgroundColor: colors.surface,
    overflow: 'hidden',
  },
  item: { flexDirection: 'row', alignItems: 'center', gap: space(3), padding: space(3), minHeight: 52 },
  itemBorder: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.border },
  chosen: {
    borderWidth: 1.5,
    borderColor: colors.accent,
    backgroundColor: colors.accentSoft,
    borderRadius: radius.sm,
    padding: space(3.5),
    gap: space(3),
  },
  change: { alignSelf: 'flex-start', paddingVertical: space(1) },
});
