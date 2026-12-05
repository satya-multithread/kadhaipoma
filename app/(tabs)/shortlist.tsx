import { useRouter } from 'expo-router';
import React, { useEffect, useState } from 'react';
import { ActivityIndicator, Text, View } from 'react-native';
import { LiveMatchCard } from '@/components/MatchCard';
import { TabScreen } from '@/components/TabScreen';
import { Card, EmptyState, ScreenHeader, SectionHeader, styles } from '@/components/ui';
import { colors, space } from '@/constants/theme';
import { getMatch } from '@/services/discovery';
import { useSession } from '@/state/session';
import { useShortlist } from '@/state/shortlist';
import type { MatchProfile } from '@/types/domain';

/** Shortlisted profiles and interests sent, for the profile the user is acting for. Shared with the family. */
export default function ShortlistScreen() {
  const router = useRouter();
  const { activeProfile: viewer } = useSession();
  const { shortlisted, sentTo, sent: sentInterests, decide } = useShortlist();
  const [profiles, setProfiles] = useState<Record<string, MatchProfile> | null>(null);

  const ids = [...new Set([...sentTo, ...shortlisted])];
  const idsKey = ids.join(',');

  useEffect(() => {
    if (!viewer) return;
    let live = true;
    const wanted = idsKey ? idsKey.split(',') : [];
    Promise.all(wanted.map((id) => getMatch(viewer, id))).then((found) => {
      if (!live) return;
      const byId: Record<string, MatchProfile> = {};
      found.forEach((m) => {
        if (m) byId[m.id] = m;
      });
      setProfiles(byId);
    });
    return () => {
      live = false;
    };
  }, [viewer, idsKey]);

  if (!viewer) return null;
  const openMatch = (id: string) => router.push({ pathname: '/profile/[id]', params: { id } });
  const sent = sentTo.map((id) => profiles?.[id]).filter((m): m is MatchProfile => !!m);
  const saved = shortlisted
    .filter((id) => !sentTo.includes(id))
    .map((id) => profiles?.[id])
    .filter((m): m is MatchProfile => !!m);

  return (
    <TabScreen
      header={<ScreenHeader title="Shortlist" subtitle="Everyone in the family on this profile sees the same list." />}
    >
      {decide && !decide.allowed && (
        <Card style={{ backgroundColor: colors.accentSoft, borderColor: colors.accentSoft }}>
          <Text style={[styles.body, { color: colors.accentInk }]}>{decide.reason}</Text>
        </Card>
      )}

      {profiles === null ? (
        <ActivityIndicator color={colors.primary} style={{ marginTop: space(8) }} />
      ) : ids.length === 0 ? (
        <EmptyState
          icon="star-outline"
          title="Nothing shortlisted yet"
          text="Tap Shortlist on any match to keep them here, and send an interest when you’re ready."
          action={{ title: 'See matches', icon: 'heart-outline', onPress: () => router.push('/matches') }}
        />
      ) : (
        <>
          {sent.length > 0 && (
            <View style={{ gap: space(3) }}>
              <SectionHeader title="Interest sent" detail={`${sent.length} waiting for a reply`} />
              {sent.map((m) => {
                const interest = sentInterests.find((i) => i.toProfileId === m.id);
                return (
                  <View key={m.id} style={{ gap: space(1.5) }}>
                    <LiveMatchCard match={m} onPress={() => openMatch(m.id)} />
                    {interest && (
                      <Text style={[styles.muted, { fontSize: 13, paddingHorizontal: space(2) }]}>
                        Your reason: “{interest.reason}”{interest.note ? ` · ${interest.note}` : ''}
                      </Text>
                    )}
                  </View>
                );
              })}
            </View>
          )}
          {saved.length > 0 && (
            <View style={{ gap: space(3) }}>
              <SectionHeader title="Shortlisted" detail={String(saved.length)} />
              {saved.map((m) => (
                <LiveMatchCard key={m.id} match={m} onPress={() => openMatch(m.id)} />
              ))}
            </View>
          )}
        </>
      )}
    </TabScreen>
  );
}
