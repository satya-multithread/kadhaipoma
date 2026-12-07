import { Stack, router, useLocalSearchParams } from 'expo-router';
import React, { useEffect, useState } from 'react';
import { ActivityIndicator, Alert, Linking, ScrollView, Switch, Text, View } from 'react-native';
import { EventMap } from '@/components/EventMap';
import { Button, Card, Pill, formatDate, formatTime, styles } from '@/components/ui';
import { fetchAttendees, sendInterest } from '@/services/attendees';
import { googleMapsUrl } from '@/services/invitation';
import { useSession } from '@/state/session';
import { usesAstrology } from '@/services/permissions';
import { useStore } from '@/state/store';
import { colors, space } from '@/constants/theme';
import { NameWithBadge } from '@/components/VerifiedBadge';
import type { Attendee } from '@/types/domain';

export default function EventScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { state, dispatch } = useStore();
  const event = state.events.find((e) => e.id === id);
  const [attendees, setAttendees] = useState<Attendee[] | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const { activeProfile } = useSession();
  const viewerGender = activeProfile?.gender;

  useEffect(() => {
    if (!event?.visibleToOthers) return setAttendees(null);
    let live = true;
    fetchAttendees(event.id, viewerGender).then((a) => live && setAttendees(a)).catch(() => live && setAttendees([]));
    return () => {
      live = false;
    };
  }, [event?.id, event?.visibleToOthers, viewerGender]);

  if (!event) return <Text style={{ padding: space(5) }}>This wedding isn’t in your list.</Text>;

  async function interested(a: Attendee) {
    setBusy(a.id);
    try {
      const status = await sendInterest(event!.id, a.id, activeProfile!.id);
      dispatch({ type: 'setInterest', attendeeId: a.id, status });
    } catch (e) {
      const message = e instanceof Error ? e.message : String(e);
      // No photo yet: offer the way to add one, so the family isn't left at a dead end.
      if (!activeProfile?.photos?.length) {
        Alert.alert('Add a photo first', message, [
          { text: 'Not now', style: 'cancel' },
          { text: 'Add a photo', onPress: () => router.push('/photos') },
        ]);
      } else {
        Alert.alert('Couldn’t send', message);
      }
    } finally {
      setBusy(null);
    }
  }

  return (
    <ScrollView contentContainerStyle={{ padding: space(4), gap: space(4) }}>
      <Stack.Screen options={{ title: `${event.brideName.split(' ')[0]} & ${event.groomName.split(' ')[0]}` }} />

      <View>
        <Text style={styles.h1}>
          {event.brideName} & {event.groomName}
        </Text>
        <Text style={[styles.muted, { marginTop: space(1) }]}>
          {formatDate(event.date)} · Muhurtham {formatTime(event.time)}
        </Text>
      </View>

      <EventMap events={[event]} height={160} />
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: space(3) }}>
        <View style={{ flex: 1 }}>
          <Text style={[styles.body, { fontWeight: '700' }]}>{event.venueName}</Text>
          <Text style={styles.muted}>{event.venueAddress}</Text>
        </View>
        <Button title="Directions" variant="secondary" onPress={() => Linking.openURL(googleMapsUrl(event))} />
      </View>

      <Card style={{ flexDirection: 'row', alignItems: 'center', gap: space(3) }}>
        <View style={{ flex: 1 }}>
          <Text style={[styles.body, { fontWeight: '700' }]}>Show my profile to families here</Text>
          <Text style={[styles.muted, { fontSize: 13 }]}>
            Only other guests of this wedding who’ve turned this on can see you — and you them.
          </Text>
        </View>
        <Switch
          value={event.visibleToOthers}
          onValueChange={(v) => dispatch({ type: 'setVisibility', eventId: event.id, visible: v })}
          trackColor={{ true: colors.primary, false: colors.border }}
        />
      </Card>

      {!event.visibleToOthers ? (
        <Text style={[styles.muted, { textAlign: 'center', paddingHorizontal: space(4) }]}>
          Turn this on to see eligible {viewerGender === 'male' ? 'brides' : 'grooms'} and their families attending this
          wedding.
        </Text>
      ) : attendees === null ? (
        <ActivityIndicator color={colors.primary} style={{ marginTop: space(4) }} />
      ) : (
        <View style={{ gap: space(3) }}>
          <Text style={styles.h2}>
            {attendees.length} {attendees.length === 1 ? 'family' : 'families'} from your circles are attending
          </Text>
          {attendees.map((a) => {
            const status = state.interests[a.id] ?? 'none';
            return (
              <Card key={a.id} style={{ gap: space(2) }}>
                <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
                  <NameWithBadge verified={a.verified} style={styles.h2}>
                    {a.name}, {a.age}
                  </NameWithBadge>
                  {usesAstrology(activeProfile) && a.horoscopeMatch != null && <Pill icon="sparkles-outline" text={`Porutham ${a.horoscopeMatch}/10`} tone="gold" />}
                </View>
                <Text style={styles.muted}>
                  {a.profession} · {a.city}
                  {a.community ? ` · ${a.community}` : ''}
                </Text>
                <Text style={styles.body}>
                  👪 Coming with {a.comingWith.toLowerCase()} · {a.relationToCouple}
                </Text>
                <Text style={[styles.muted, { fontSize: 13 }]}>🤝 {a.mutualConnections} mutual connections</Text>

                {status === 'mutual' ? (
                  <View style={{ backgroundColor: '#E4F2E5', padding: space(3), borderRadius: 10 }}>
                    <Text style={[styles.body, { color: colors.success, fontWeight: '700' }]}>Both families are interested 🎉</Text>
                    <Text style={[styles.muted, { fontSize: 13 }]}>
                      We’ll remind you both on the wedding day. Ask a mutual relative to introduce you, or say hello after the
                      muhurtham.
                    </Text>
                  </View>
                ) : status === 'sent' ? (
                  <Pill text="Invite sent — waiting for their family" />
                ) : (
                  <Button title="We’d like to be introduced" onPress={() => interested(a)} loading={busy === a.id} />
                )}
              </Card>
            );
          })}
        </View>
      )}
    </ScrollView>
  );
}
