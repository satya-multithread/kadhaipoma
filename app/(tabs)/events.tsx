import { useRouter } from 'expo-router';
import React from 'react';
import { Pressable, ScrollView, Text, View } from 'react-native';
import { EventMap } from '@/components/EventMap';
import { Button, Card, Pill, formatDate, formatTime, styles } from '@/components/ui';
import { useStore } from '@/state/store';
import { space } from '@/constants/theme';

export default function EventsScreen() {
  const router = useRouter();
  const { state } = useStore();
  const events = [...state.events].sort((a, b) => a.date.localeCompare(b.date));

  if (events.length === 0) {
    return (
      <View style={{ flex: 1, padding: space(6), justifyContent: 'center', alignItems: 'center' }}>
        <Text style={{ fontSize: 48 }}>💌</Text>
        <Text style={[styles.h2, { marginTop: space(3), textAlign: 'center' }]}>Going to a wedding soon?</Text>
        <Text style={[styles.muted, { textAlign: 'center', marginTop: space(2), marginBottom: space(6) }]}>
          Scan the wedding invitation — a printed card or a digital invite. We’ll add the wedding here and show you families from your
          circle who are attending too.
        </Text>
        <Button title="Scan an invitation" onPress={() => router.push('/scan')} style={{ alignSelf: 'stretch' }} />
      </View>
    );
  }

  return (
    <ScrollView contentContainerStyle={{ padding: space(4), gap: space(3) }}>
      <Button title="💌  Scan another invitation" onPress={() => router.push('/scan')} />
      <EventMap events={events} height={170} />
      {events.map((e) => (
        <Pressable key={e.id} onPress={() => router.push({ pathname: '/event/[id]', params: { id: e.id } })}>
          <Card style={{ gap: space(1.5) }}>
            <Text style={styles.h2}>
              {e.brideName.split(' ')[0]} & {e.groomName.split(' ')[0]}’s wedding
            </Text>
            <Text style={styles.muted}>
              {formatDate(e.date)} · {formatTime(e.time)}
            </Text>
            <Text style={styles.muted}>📍 {e.venueName}</Text>
            <View style={{ marginTop: space(1) }}>
              <Pill text={e.visibleToOthers ? 'You’re visible to families here' : 'Hidden — tap to see who’s coming'} tone={e.visibleToOthers ? 'green' : 'muted'} />
            </View>
          </Card>
        </Pressable>
      ))}
    </ScrollView>
  );
}
