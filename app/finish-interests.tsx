import { type Href, useLocalSearchParams, useRouter } from 'expo-router';
import React, { useEffect, useMemo, useState } from 'react';
import { FormScroll } from '@/components/FormScroll';
import { ActivityIndicator, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { Button, Card, styles as ui } from '@/components/ui';
import { colors, space } from '@/constants/theme';
import {
  MAX_PICKS_PER_CATEGORY,
  ONBOARDING_CATEGORIES,
  addCustomTag,
  listInterestTags,
  setProfileInterests,
} from '@/services/interests';
import { useSession } from '@/state/session';
import type { InterestCategory, InterestTag } from '@/types/domain';
import { useT } from '@/state/language';

const COLLAPSED_COUNT = 12;

/**
 * The last step of "Finish the profile": one screen of tappable chips, about 30 seconds, skippable.
 * Feeds "interests in common" matching. Goes back to where "Finish the profile" was opened from.
 */
export default function InterestsScreen() {
  const router = useRouter();
  const { then } = useLocalSearchParams<{ then?: string }>();
  const t = useT();
  const { session, account, activeProfile, refresh } = useSession();
  const [tags, setTags] = useState<InterestTag[] | null>(null);
  const [selected, setSelected] = useState<Set<number>>(new Set());
  const [expanded, setExpanded] = useState<Set<InterestCategory>>(new Set());
  const [otherFor, setOtherFor] = useState<InterestCategory | null>(null);
  const [otherText, setOtherText] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    listInterestTags(activeProfile?.languagesKnown).then(setTags);
  }, [activeProfile]);

  const byCategory = useMemo(() => {
    const map = new Map<InterestCategory, InterestTag[]>();
    for (const t of tags ?? []) map.set(t.category, [...(map.get(t.category) ?? []), t]);
    return map;
  }, [tags]);

  const countIn = (category: InterestCategory) =>
    (byCategory.get(category) ?? []).filter((t) => selected.has(t.id)).length;

  function toggle(t: InterestTag) {
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(t.id)) next.delete(t.id);
      else if (countIn(t.category) < MAX_PICKS_PER_CATEGORY) next.add(t.id);
      return next;
    });
  }

  async function addOther(category: InterestCategory) {
    const label = otherText.trim();
    if (label.length < 2) return;
    const created = await addCustomTag(category, label);
    setTags((prev) => (prev && !prev.some((t) => t.id === created.id) ? [...prev, created] : prev));
    if (countIn(category) < MAX_PICKS_PER_CATEGORY) setSelected((prev) => new Set(prev).add(created.id));
    setOtherText('');
    setOtherFor(null);
  }

  async function finish(save: boolean) {
    if (!session || !activeProfile) return;
    setSaving(true);
    setError(null);
    try {
      if (save) await setProfileInterests(activeProfile.id, [...selected]);
      await refresh();
      // First time through: the recommended partner preferences close onboarding (app/match-preferences.tsx).
      if (!activeProfile.partnerPrefs?.feedFilters) {
        router.replace({ pathname: '/match-preferences', params: then ? { then } : {} } as Href);
        return;
      }
      // Carry on to what they were doing (e.g. Send interest), or go back to where they came from.
      if (then) router.replace(then as Href);
      else router.back();
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
      setSaving(false);
    }
  }

  if (!tags) return <ActivityIndicator color={colors.primary} style={{ marginTop: space(10) }} />;
  const forSelf = account?.role === 'candidate';
  const name = activeProfile?.fullName.split(' ')[0];

  return (
    <View style={{ flex: 1 }}>
      <FormScroll
        contentContainerStyle={{
          padding: space(5),
          gap: space(4),
          paddingBottom: space(8),
        }}
      >
        <View>
          <Text style={ui.h2}>{forSelf || !name ? t('A little about what you enjoy') : t('What does {name} enjoy?', { name })}</Text>
          <Text style={[ui.muted, { marginTop: space(1) }]}>
            {t('Tap up to {n} in each. We use these to show what you have in common with a match.', { n: MAX_PICKS_PER_CATEGORY })}
          </Text>
        </View>

        {ONBOARDING_CATEGORIES.map(({ category, title, hint }) => {
          const all = byCategory.get(category) ?? [];
          const isOpen = expanded.has(category);
          // Keep picked chips visible even when the list is collapsed.
          const visible = isOpen ? all : all.filter((t, i) => i < COLLAPSED_COUNT || selected.has(t.id));
          const count = countIn(category);
          return (
            <Card key={category} style={{ gap: space(3) }}>
              <View
                style={{
                  flexDirection: 'row',
                  justifyContent: 'space-between',
                  alignItems: 'baseline',
                }}
              >
                <Text style={[ui.body, { fontWeight: '700' }]}>{t(title)}</Text>
                <Text style={[ui.muted, { fontSize: 13 }]}>
                  {count}/{MAX_PICKS_PER_CATEGORY}
                </Text>
              </View>
              <Text style={[ui.muted, { fontSize: 13, marginTop: -space(2) }]}>{t(hint)}</Text>
              <View style={s.chips}>
                {visible.map((t) => {
                  const on = selected.has(t.id);
                  const full = !on && count >= MAX_PICKS_PER_CATEGORY;
                  return (
                    <Pressable
                      key={t.id}
                      onPress={() => toggle(t)}
                      disabled={full}
                      accessibilityRole="button"
                      accessibilityState={{ selected: on, disabled: full }}
                      style={[s.chip, on && s.chipOn, full && { opacity: 0.4 }]}
                    >
                      <Text style={[s.chipText, on && { color: '#fff' }]}>
                        {on ? '✓ ' : ''}
                        {t.label}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>
              <View style={{ flexDirection: 'row', gap: space(4) }}>
                {all.length > COLLAPSED_COUNT && (
                  <Pressable onPress={() => setExpanded((e) => toggleIn(e, category))} accessibilityRole="button">
                    <Text style={s.link}>{isOpen ? t('Show fewer') : t('Show all {n}', { n: all.length })}</Text>
                  </Pressable>
                )}
                <Pressable
                  onPress={() => setOtherFor(otherFor === category ? null : category)}
                  accessibilityRole="button"
                >
                  <Text style={s.link}>{t('+ Other')}</Text>
                </Pressable>
              </View>
              {otherFor === category && (
                <View style={{ flexDirection: 'row', gap: space(2) }}>
                  <TextInput
                    value={otherText}
                    onChangeText={setOtherText}
                    placeholder={t('Type a name')}
                    placeholderTextColor={colors.muted}
                    style={[ui.input, { flex: 1 }]}
                    autoFocus
                    onSubmitEditing={() => addOther(category)}
                  />
                  <Button title={t('Add')} variant="secondary" onPress={() => addOther(category)} />
                </View>
              )}
            </Card>
          );
        })}
        {error ? <Text style={{ color: colors.primary }}>{error}</Text> : null}
      </FormScroll>

      <View style={s.footer}>
        <Button
          title={selected.size ? `${t('Save & continue')} (${selected.size})` : t('Save & continue')}
          onPress={() => finish(true)}
          loading={saving}
        />
        <Button title={t('Skip for now')} variant="ghost" onPress={() => finish(false)} disabled={saving} />
      </View>
    </View>
  );
}

function toggleIn<T>(set: Set<T>, v: T) {
  const next = new Set(set);
  if (next.has(v)) next.delete(v);
  else next.add(v);
  return next;
}

const s = StyleSheet.create({
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: space(2) },
  chip: {
    minHeight: 44,
    justifyContent: 'center',
    paddingVertical: space(2),
    paddingHorizontal: space(3.5),
    borderRadius: 999,
    borderWidth: 1.5,
    borderColor: colors.border,
    backgroundColor: colors.surface,
  },
  chipOn: { backgroundColor: colors.primary, borderColor: colors.primary },
  chipText: { color: colors.text, fontWeight: '600', fontSize: 14 },
  link: { color: colors.primary, fontWeight: '600', fontSize: 14 },
  footer: {
    padding: space(4),
    gap: space(1),
    borderTopWidth: 1,
    borderTopColor: colors.border,
    backgroundColor: colors.surface,
  },
});
