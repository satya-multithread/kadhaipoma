import { Ionicons } from '@expo/vector-icons';
import { type Href, useLocalSearchParams, useRouter } from 'expo-router';
import React, { useMemo, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Button, styles as ui } from '@/components/ui';
import { colors, radius, space } from '@/constants/theme';
import { heightRangeLabel, recommendedFilters } from '@/services/discovery';
import { FAMILY_STATUS, MARITAL } from '@/services/onboardingScript';
import { saveFeedFilters } from '@/services/profiles';
import { useLanguage } from '@/state/language';
import { useSession } from '@/state/session';
import { type MatchFilters, NO_FILTERS } from '@/types/domain';

type Key = 'height' | 'maritalStatus' | 'community' | 'familyStatus' | 'city';

/**
 * The last screen of onboarding (founder, 2026-12-11): "we've set a few preferences from what you told us". Shows
 * each recommended Matches filter (services/discovery.ts → recommendedFilters) with a tick to keep it, and what's
 * left for them to choose. Confirm saves them (profiles.saveFeedFilters) and opens Matches with them. Shown once,
 * after interests; the filters can be changed any time from Filter on Matches.
 */
export default function MatchPreferencesScreen() {
  const router = useRouter();
  const { then } = useLocalSearchParams<{ then?: string }>();
  const { t, lang } = useLanguage();
  const { session, account, activeProfile: p, refresh } = useSession();
  const recommended = useMemo(() => (p ? recommendedFilters(p) : NO_FILTERS), [p]);
  const [off, setOff] = useState<Set<Key>>(new Set());
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!session || !p) return <ActivityIndicator color={colors.primary} style={{ marginTop: space(10) }} />;

  const forSelf = account?.role === 'candidate';
  const name = p.fullName.split(' ')[0];
  const partners = p.gender === 'female' ? t('Grooms') : t('Brides');
  const casteNoBar = (p.partnerCaste ?? 'any') === 'any';

  const rows: { key: Key; icon: React.ComponentProps<typeof Ionicons>['name']; title: string; value: string; why: string }[] = [];
  if (recommended.height)
    rows.push({
      key: 'height',
      icon: 'resize-outline',
      title: t('Height'),
      value: heightRangeLabel(recommended.height),
      why: forSelf ? t('Around your height') : t('Around {name}’s height', { name }),
    });
  if (recommended.maritalStatus)
    rows.push({
      key: 'maritalStatus',
      icon: 'heart-outline',
      title: t('Marital status'),
      value: t(MARITAL[recommended.maritalStatus]),
      why: t('Same as {name}', { name: forSelf ? t('yours') : name }),
    });
  if (recommended.community)
    rows.push({ key: 'community', icon: 'people-outline', title: t('Community'), value: recommended.community, why: t('Your own community') });
  if (recommended.familyStatus) {
    const fs = FAMILY_STATUS[recommended.familyStatus];
    rows.push({
      key: 'familyStatus',
      icon: 'home-outline',
      title: t('Family status'),
      value: lang === 'ta' ? fs.ta : fs.en,
      why: t('Same as your family'),
    });
  }
  if (recommended.city)
    rows.push({ key: 'city', icon: 'location-outline', title: t('Location'), value: recommended.city, why: t('Where your family lives') });

  function toggle(k: Key) {
    setOff((prev) => {
      const next = new Set(prev);
      if (next.has(k)) next.delete(k);
      else next.add(k);
      return next;
    });
  }

  async function confirm() {
    if (!session || !p) return;
    setSaving(true);
    setError(null);
    try {
      const chosen: MatchFilters = { ...recommended };
      for (const k of off) chosen[k] = null;
      await saveFeedFilters(session.userId, p.id, chosen);
      await refresh();
      router.replace((then ?? '/(tabs)/matches') as Href);
    } catch (e) {
      setError(e instanceof Error ? t(e.message) : String(e));
      setSaving(false);
    }
  }

  return (
    <SafeAreaView edges={['bottom']} style={{ flex: 1, backgroundColor: colors.bg }}>
      <ScrollView contentContainerStyle={{ padding: space(5), gap: space(5), paddingBottom: space(8) }}>
        <View style={{ gap: space(2) }}>
          <View style={s.badge}>
            <Ionicons name="sparkles" size={22} color={colors.primary} />
          </View>
          <Text style={ui.h2} accessibilityRole="header">
            {forSelf ? t('We’ve set up your partner preferences') : t('We’ve set up partner preferences for {name}', { name })}
          </Text>
          <Text style={ui.body}>
            {t(
              'From what you told us, we’ve picked a few filters to find the best matches. Untick anything you don’t want. You can change them any time from Filter on Matches.',
            )}
          </Text>
        </View>

        <View style={s.card}>
          <Text style={s.cardTitle}>{t('{partners} we’ll show', { partners })}</Text>
          {rows.map((r, i) => {
            const on = !off.has(r.key);
            return (
              <Pressable
                key={r.key}
                onPress={() => toggle(r.key)}
                accessibilityRole="checkbox"
                accessibilityState={{ checked: on }}
                style={({ pressed }) => [s.row, i > 0 && s.rowBorder, pressed && { opacity: 0.7 }]}
              >
                <View style={s.icon}>
                  <Ionicons name={r.icon} size={18} color={colors.primary} />
                </View>
                <View style={{ flex: 1, gap: 2 }}>
                  <Text style={[ui.muted, { fontSize: 13 }]}>{r.title}</Text>
                  <Text style={[ui.body, { fontWeight: '700' }, !on && s.offText]}>{r.value}</Text>
                  <Text style={[ui.muted, { fontSize: 13 }]}>{on ? r.why : t('Not filtered')}</Text>
                </View>
                <View style={[s.tick, on && s.tickOn]}>{on ? <Ionicons name="checkmark" size={16} color="#fff" /> : null}</View>
              </Pressable>
            );
          })}
          {casteNoBar ? (
            <View style={[s.row, rows.length > 0 && s.rowBorder]}>
              <View style={s.icon}>
                <Ionicons name="people-outline" size={18} color={colors.primary} />
              </View>
              <View style={{ flex: 1, gap: 2 }}>
                <Text style={[ui.muted, { fontSize: 13 }]}>{t('Community')}</Text>
                <Text style={[ui.body, { fontWeight: '700' }]}>{t('All communities')}</Text>
                <Text style={[ui.muted, { fontSize: 13 }]}>{t('You chose caste no bar')}</Text>
              </View>
            </View>
          ) : null}
        </View>

        <View style={s.left}>
          <Text style={[ui.body, { fontWeight: '700' }]}>{t('Left for you to choose')}</Text>
          <Text style={[ui.muted, { fontSize: 14 }]}>
            {t('Education, career, age, food and horoscope match aren’t filtered. Pick them any time from Filter on Matches.')}
          </Text>
        </View>

        {error ? <Text style={[ui.body, { color: colors.danger }]}>{error}</Text> : null}
        <Button title={t('Confirm and see matches')} onPress={confirm} loading={saving} />
      </ScrollView>
    </SafeAreaView>
  );
}

const s = StyleSheet.create({
  badge: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: colors.primarySoft,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: space(1),
  },
  card: {
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.border,
    paddingHorizontal: space(4),
    paddingTop: space(4),
  },
  cardTitle: { fontSize: 13, fontWeight: '700', color: colors.primary, letterSpacing: 0.5, textTransform: 'uppercase', marginBottom: space(1) },
  row: { flexDirection: 'row', alignItems: 'center', gap: space(3), paddingVertical: space(3.5) },
  rowBorder: { borderTopWidth: 1, borderTopColor: colors.border },
  icon: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: colors.primarySoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  tick: {
    width: 24,
    height: 24,
    borderRadius: 6,
    borderWidth: 2,
    borderColor: colors.faint,
    alignItems: 'center',
    justifyContent: 'center',
  },
  tickOn: { backgroundColor: colors.primary, borderColor: colors.primary },
  offText: { color: colors.faint, textDecorationLine: 'line-through' },
  left: { gap: space(1), padding: space(4), borderRadius: radius.lg, backgroundColor: colors.primarySoft },
});
