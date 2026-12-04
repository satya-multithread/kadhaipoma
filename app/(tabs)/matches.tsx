import { useRouter } from 'expo-router';
import React, { useEffect, useState } from 'react';
import { ActivityIndicator, ScrollView, Text, View } from 'react-native';
import { KalyanaVirunthu } from '@/components/KalyanaVirunthu';
import { LiveMatchCard } from '@/components/MatchCard';
import { MatchFilterBar } from '@/components/MatchFilterBar';
import { Button, styles } from '@/components/ui';
import { colors, space } from '@/constants/theme';
import { type FilterOptions, fetchMatches, getFilterOptions } from '@/services/discovery';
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
  const [options, setOptions] = useState<FilterOptions>({ communities: [], cities: [], rasis: [] });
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
    <ScrollView contentContainerStyle={{ padding: space(4), gap: space(4) }}>
      <View style={{ gap: space(1) }}>
        <Text style={styles.h1}>{isGuardian ? `Matches for ${firstName}` : 'Your matches'}</Text>
        <Text style={styles.muted}>
          {matches == null
            ? `Finding ${who} for ${isGuardian ? firstName : 'you'}…`
            : `${countLabel(matches.length)} · best horoscope match first`}
        </Text>
      </View>

      <View style={{ gap: space(2) }}>
        <MatchFilterBar filters={filters} options={options} onChange={setFilters} />
        <Text style={[styles.muted, { fontSize: 12 }]}>
          Filter by age, community, location, star or horoscope match.
        </Text>
      </View>

      {matches == null ? (
        <ActivityIndicator color={colors.primary} style={{ marginVertical: space(8) }} />
      ) : matches.length === 0 ? (
        <View style={{ gap: space(3), alignItems: 'center', paddingVertical: space(6) }}>
          <Text style={[styles.body, { textAlign: 'center' }]}>No {who} match all these filters yet.</Text>
          <Button title="Clear filters" variant="secondary" onPress={() => setFilters(NO_FILTERS)} />
        </View>
      ) : (
        matches.slice(0, FIRST_BATCH).map((m) => <LiveMatchCard key={m.id} match={m} onPress={() => openMatch(m.id)} />)
      )}

      {virunthu}

      {matches != null && matches.length > FIRST_BATCH && (
        <>
          <Text style={styles.h2}>More matches</Text>
          {matches.slice(FIRST_BATCH).map((m) => (
            <LiveMatchCard key={m.id} match={m} onPress={() => openMatch(m.id)} />
          ))}
        </>
      )}
    </ScrollView>
  );
}
