import { useRouter } from 'expo-router';
import React, { useEffect, useState } from 'react';
import { ActivityIndicator, ScrollView, Text, View } from 'react-native';
import { LiveMatchCard } from '@/components/MatchCard';
import { Button, Card, styles } from '@/components/ui';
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
    <ScrollView contentContainerStyle={{ padding: space(4), gap: space(4) }}>
      <View style={{ gap: space(1) }}>
        <Text style={styles.h1}>Shortlist</Text>
        <Text style={styles.muted}>Everyone in the family on this profile sees the same list.</Text>
      </View>

      {decide && !decide.allowed && (
        <Card style={{ borderColor: colors.accent }}>
          <Text style={styles.body}>{decide.reason}</Text>
        </Card>
      )}

      {profiles === null ? (
        <ActivityIndicator color={colors.primary} style={{ marginTop: space(8) }} />
      ) : ids.length === 0 ? (
        <View style={{ alignItems: 'center', gap: space(3), paddingVertical: space(8) }}>
          <Text style={{ fontSize: 44 }}>☆</Text>
          <Text style={[styles.h2, { textAlign: 'center' }]}>Nothing shortlisted yet</Text>
          <Text style={[styles.muted, { textAlign: 'center' }]}>
            Tap “☆ Shortlist” on any match to keep them here, and send an interest when you’re ready.
          </Text>
          <Button title="See matches" onPress={() => router.push('/matches')} />
        </View>
      ) : (
        <>
          {sent.length > 0 && (
            <View style={{ gap: space(3) }}>
              <Text style={styles.h2}>Interest sent ({sent.length})</Text>
              <Text style={[styles.muted, { marginTop: -space(2) }]}>Waiting for their family to respond.</Text>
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
              <Text style={styles.h2}>Shortlisted ({saved.length})</Text>
              {saved.map((m) => (
                <LiveMatchCard key={m.id} match={m} onPress={() => openMatch(m.id)} />
              ))}
            </View>
          )}
        </>
      )}
    </ScrollView>
  );
}
