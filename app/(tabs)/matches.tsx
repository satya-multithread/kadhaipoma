import { useRouter } from 'expo-router';
import React, { useEffect, useState } from 'react';
import { Ionicons } from '@expo/vector-icons';
import { ActivityIndicator, Pressable, Text } from 'react-native';
import { KalyanaVirunthu } from '@/components/KalyanaVirunthu';
import { LiveMatchCard } from '@/components/MatchCard';
import { MatchFilterBar } from '@/components/MatchFilterBar';
import { TabScreen } from '@/components/TabScreen';
import { EmptyState, ScreenHeader, SectionHeader, styles } from '@/components/ui';
import { colors, space } from '@/constants/theme';
import { type FilterOptions, fetchMatches, getFilterOptions } from '@/services/discovery';
import { describePartnerPreference } from '@/services/onboardingScript';
import { useSession } from '@/state/session';
import { useStore } from '@/state/store';
import { type MatchFilters, type MatchProfile, NO_FILTERS } from '@/types/domain';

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
  const [filters, setFilters] = useState<MatchFilters>(NO_FILTERS);
  const [options, setOptions] = useState<FilterOptions>({
    communities: [],
    cities: [],
    rasis: [],
  });
  const [matches, setMatches] = useState<MatchProfile[] | null>(null);

  useEffect(() => {
    if (!viewer) return;
    getFilterOptions(viewer).then(setOptions);
  }, [viewer]);

  useEffect(() => {
    if (!viewer) return;
    let live = true;
    setMatches(null);
    fetchMatches(viewer, filters)
      .then((m) => live && setMatches(m))
      .catch(() => live && setMatches([]));
    return () => {
      live = false;
    };
  }, [viewer, filters]);

  if (!viewer) {
    return <Text style={[styles.muted, { padding: space(5) }]}>No profile yet.</Text>;
  }

  const firstName = viewer.fullName.split(' ')[0];
  const isGuardian = account?.role === 'family_guardian';
  const who = viewer.gender === 'female' ? 'grooms' : 'brides';
  const countLabel = (n: number) => `${n} ${n === 1 ? who.slice(0, -1) : who}`;
  const preference = describePartnerPreference(viewer);
  const narrowed =
    viewer.partnerReligion === 'same' || (!!viewer.community && (viewer.partnerCaste ?? 'any') !== 'any');
  const openMatch = (id: string) => router.push({ pathname: '/profile/[id]', params: { id } });

  const virunthu = (
    <KalyanaVirunthu
      viewer={viewer}
      events={state.events}
      onOpenEvent={(id) => router.push({ pathname: '/event/[id]', params: { id } })}
      onScan={() => router.push('/scan')}
    />
  );

  return (
    <TabScreen
      header={
        <ScreenHeader
          title={isGuardian ? `Matches for ${firstName}` : 'Your matches'}
          subtitle={
            matches == null
              ? `Finding ${who} for ${isGuardian ? firstName : 'you'}…`
              : `${countLabel(matches.length)} · best horoscope match first`
          }
        />
      }
    >
      <MatchFilterBar filters={filters} options={options} onChange={setFilters} />
      {narrowed && (
        <Pressable
          onPress={() => router.push('/edit-profile')}
          accessibilityRole="button"
          accessibilityLabel={`Looking for ${preference}. Change`}
          style={{ flexDirection: 'row', alignItems: 'center', gap: space(2), minHeight: 44 }}
        >
          <Ionicons name="people-outline" size={16} color={colors.accentInk} />
          <Text style={[styles.caption, { flex: 1, color: colors.muted }]}>
            Looking for <Text style={{ color: colors.text, fontWeight: '600' }}>{preference}</Text>
          </Text>
          <Text style={[styles.caption, { color: colors.primary, fontWeight: '600' }]}>Change</Text>
        </Pressable>
      )}

      {matches == null ? (
        <ActivityIndicator color={colors.primary} style={{ marginVertical: space(8) }} />
      ) : matches.length === 0 ? (
        <EmptyState
          icon="options-outline"
          title={`No ${who} match all these filters`}
          text="Try removing a filter or two. New profiles join every week."
          action={{
            title: 'Clear filters',
            onPress: () => setFilters(NO_FILTERS),
          }}
        />
      ) : (
        matches.slice(0, FIRST_BATCH).map((m) => <LiveMatchCard key={m.id} match={m} onPress={() => openMatch(m.id)} />)
      )}

      {virunthu}

      {matches != null && matches.length > FIRST_BATCH && (
        <>
          <SectionHeader title="More matches" detail={`${matches.length - FIRST_BATCH} more`} />
          {matches.slice(FIRST_BATCH).map((m) => (
            <LiveMatchCard key={m.id} match={m} onPress={() => openMatch(m.id)} />
          ))}
        </>
      )}
    </TabScreen>
  );
}
