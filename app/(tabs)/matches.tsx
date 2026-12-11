import { useRouter } from 'expo-router';
import React, { useEffect, useState } from 'react';
import { Ionicons } from '@expo/vector-icons';
import { ActivityIndicator, Pressable, Text } from 'react-native';
import { HiddenToast } from '@/components/HiddenToast';
import { KalyanaVirunthu } from '@/components/KalyanaVirunthu';
import { LiveMatchCard } from '@/components/MatchCard';
import { MatchFilterBar, MatchSearchBar, activeCount } from '@/components/MatchFilterBar';
import { StillLookingCard } from '@/components/StillLookingCard';
import { TabScreen } from '@/components/TabScreen';
import { Button, Card, EmptyState, ScreenHeader, SectionHeader, styles } from '@/components/ui';
import { colors, fonts, radius, space } from '@/constants/theme';
import { type FilterOptions, NO_FILTER_OPTIONS, fetchMatches, getFilterOptions } from '@/services/discovery';
import { getHoroscope, isCasteNoBar } from '@/services/profiles';
import { usesAstrology } from '@/services/permissions';
import { describePartnerPreference } from '@/services/onboardingScript';
import { useFinishFirst } from '@/state/finishFirst';
import { useLanguage } from '@/state/language';
import { useSession } from '@/state/session';
import { useShortlist } from '@/state/shortlist';
import { useStore } from '@/state/store';
import { type MatchFilters, type MatchProfile, type MatchSort, NO_FILTERS } from '@/types/domain';

/** How many matches to show before the Kalyana Virunthu section. */
const FIRST_BATCH = 3;

/**
 * Home after onboarding: a standard matches feed with the filters up front, then the Kalyana Virunthu section
 * (matches attending the same upcoming weddings), then the rest of the feed.
 */
export default function MatchesScreen() {
  const router = useRouter();
  const { account, activeProfile: viewer } = useSession();
  const { state } = useStore();
  const finishFirst = useFinishFirst();
  const { waiting, hidden } = useShortlist();
  const { lang, t } = useLanguage();
  // Opens with the filters confirmed after onboarding (app/match-preferences.tsx). Before that, the caste filter
  // starts from the saved preference. Changing them here only narrows this visit.
  const startFilters = (): MatchFilters =>
    viewer?.partnerPrefs?.feedFilters
      ? { ...NO_FILTERS, ...viewer.partnerPrefs.feedFilters }
      : { ...NO_FILTERS, community: viewer?.community && viewer.partnerCaste === 'same' ? viewer.community : null };
  const [filters, setFilters] = useState<MatchFilters>(startFilters);
  const prefKey = `${viewer?.id}|${viewer?.partnerCaste}|${viewer?.usesAstrology}|${JSON.stringify(viewer?.partnerPrefs?.feedFilters ?? null)}`;
  const [filtersFor, setFiltersFor] = useState(prefKey);
  if (filtersFor !== prefKey) {
    setFiltersFor(prefKey);
    setFilters(startFilters());
  }
  const [sort, setSort] = useState<MatchSort>('best');
  const [allFiltersOpen, setAllFiltersOpen] = useState(false);
  const [options, setOptions] = useState<FilterOptions>(NO_FILTER_OPTIONS);
  const [fetched, setMatches] = useState<MatchProfile[] | null>(null);
  // "Don't show" takes a card away at once (and Undo brings it back) without fetching again.
  const matches = fetched && fetched.filter((m) => !hidden.has(m.id));
  // No horoscope of their own yet = no porutham; the cards then say how to get one.
  const [hasHoroscope, setHasHoroscope] = useState(true);

  useEffect(() => {
    if (!viewer) return;
    getFilterOptions(viewer).then(setOptions);
    getHoroscope(viewer.id).then((h) => setHasHoroscope(h != null));
  }, [viewer]);

  useEffect(() => {
    if (!viewer) return;
    let live = true;
    setMatches(null);
    fetchMatches(viewer, filters, sort)
      .then((m) => live && setMatches(m))
      .catch(() => live && setMatches([]));
    return () => {
      live = false;
    };
  }, [viewer, filters, sort]);

  if (!viewer) {
    return <Text style={[styles.muted, { padding: space(5) }]}>No profile yet.</Text>;
  }

  const firstName = viewer.fullName.split(' ')[0];
  const isGuardian = account?.role === 'family_guardian';
  const who = viewer.gender === 'female' ? 'grooms' : 'brides';
  const countLabel = (n: number) => `${n} ${t(n === 1 ? who.slice(0, -1) : who)}`;
  const preference = describePartnerPreference(viewer, lang);
  const narrowed =
    viewer.partnerReligion === 'same' || (!!viewer.community && (viewer.partnerCaste ?? 'any') !== 'any');
  const astrology = usesAstrology(viewer);
  const savedCaste = viewer.community
    ? isCasteNoBar(viewer)
      ? t('Caste no bar')
      : [viewer.community, ...(viewer.partnerCaste === 'chosen' ? (viewer.partnerCastes ?? []) : [])].join(', ')
    : undefined;
  const openMatch = (id: string) => router.push({ pathname: '/profile/[id]', params: { id } });

  const virunthu = (
    <KalyanaVirunthu
      viewer={viewer}
      events={state.events}
      onOpenEvent={(id) => router.push({ pathname: '/event/[id]', params: { id } })}
      onScan={() => finishFirst.go('/scan')}
    />
  );

  return (
    <TabScreen
      header={
        <ScreenHeader
          title={isGuardian ? t('Matches for {name}', { name: firstName }) : t('Your matches')}
          subtitle={
            matches == null
              ? t('Finding matches…')
              : astrology && sort === 'best'
                ? `${countLabel(matches.length)} · ${t('best horoscope match first')}`
                : countLabel(matches.length)
          }
        />
      }
      // Search bar → every filter on one page (founder, 2026-12-11), full width under the title.
      below={<MatchSearchBar filtersOn={activeCount(filters)} onPress={() => setAllFiltersOpen(true)} />}
      footer={<HiddenToast />}
    >
      <StillLookingCard />
      {waiting.length > 0 && (
        <Pressable
          onPress={() => router.push('/invites')}
          accessibilityRole="button"
          style={({ pressed }) => [
            {
              flexDirection: 'row',
              alignItems: 'center',
              gap: space(3),
              minHeight: 52,
              paddingHorizontal: space(4),
              borderRadius: radius.md,
              backgroundColor: colors.surface,
              borderWidth: 1,
              borderColor: colors.border,
            },
            pressed && { opacity: 0.85 },
          ]}
        >
          <Ionicons name="mail-unread-outline" size={20} color={colors.primary} />
          <Text style={[styles.body, { flex: 1, fontFamily: fonts.semibold, color: colors.primary }]}>
            {t(waiting.length === 1 ? '1 family would like to talk' : '{n} families would like to talk', {
              n: waiting.length,
            })}
          </Text>
          <Ionicons name="chevron-forward" size={18} color={colors.primary} />
        </Pressable>
      )}
      {!finishFirst.ready && (
        <Card style={{ gap: space(3) }}>
          <Text style={styles.h2}>{isGuardian ? t('Finish {name}’s profile', { name: firstName }) : t('Finish your profile')}</Text>
          <Text style={styles.body}>
            {t('Look around as much as you like. Before you send an invite, families will want a few basics: religion, education, work and so on. It takes about three minutes.')}
          </Text>
          <Button title={t('Finish the profile')} variant="secondary" onPress={() => router.push('/finish-profile')} />
        </Card>
      )}
      <MatchFilterBar
        filters={filters}
        options={options}
        onChange={setFilters}
        astrology={astrology}
        savedCaste={savedCaste}
        allOpen={allFiltersOpen}
        onAllOpenChange={setAllFiltersOpen}
        sort={sort}
        onSort={setSort}
      />
      {narrowed && (
        <Pressable
          onPress={() => router.push('/edit-profile')}
          accessibilityRole="button"
          accessibilityLabel={`${t('Looking for')} ${preference}. ${t('Change')}`}
          style={{ flexDirection: 'row', alignItems: 'center', gap: space(2), minHeight: 44 }}
        >
          <Ionicons name="people-outline" size={16} color={colors.accentInk} />
          <Text style={[styles.caption, { flex: 1, color: colors.muted }]}>
            {t('Looking for')} <Text style={{ color: colors.text, fontWeight: '600' }}>{preference}</Text>
          </Text>
          <Text style={[styles.caption, { color: colors.primary, fontWeight: '600' }]}>{t('Change')}</Text>
        </Pressable>
      )}

      {matches == null ? (
        <ActivityIndicator color={colors.primary} style={{ marginVertical: space(8) }} />
      ) : matches.length === 0 && activeCount(filters) === 0 ? (
        // No filters to clear: the profile's own preferences (and the other side's) are what leave the feed empty.
        <EmptyState
          icon="people-outline"
          title={t('No {who} match your preferences yet', { who: t(who) })}
          text={
            narrowed
              ? t('You’re looking for {preference}. New profiles join every week, or you can widen who you’re looking for.', { preference })
              : t('New profiles join every week. Must-have partner preferences also decide who shows here.')
          }
          action={{ title: t('Change preferences'), onPress: () => router.push('/edit-profile') }}
        />
      ) : matches.length === 0 ? (
        <EmptyState
          icon="options-outline"
          title={t('No matches for all these filters')}
          text={t('Try removing a filter or two. New profiles join every week.')}
          action={{
            title: t('Clear filters'),
            onPress: () => setFilters(NO_FILTERS),
          }}
        />
      ) : (
        matches.slice(0, FIRST_BATCH).map((m) => <LiveMatchCard key={m.id} match={m} onPress={() => openMatch(m.id)} poruthamHint={!hasHoroscope} />)
      )}

      {virunthu}

      {matches != null && matches.length > FIRST_BATCH && (
        <>
          <SectionHeader title={t('More matches')} detail={t('{n} more', { n: matches.length - FIRST_BATCH })} />
          {matches.slice(FIRST_BATCH).map((m) => (
            <LiveMatchCard key={m.id} match={m} onPress={() => openMatch(m.id)} poruthamHint={!hasHoroscope} />
          ))}
        </>
      )}
    </TabScreen>
  );
}
