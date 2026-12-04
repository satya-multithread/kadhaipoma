import React from 'react';
import { ScrollView, Text, View } from 'react-native';
import { Card, Pill, styles } from '@/components/ui';
import { space } from '@/constants/theme';

const POINTS: [string, string][] = [
  ['👪', 'When an interest is accepted, the two families get a private Common room.'],
  ['💬', 'Parents, siblings and the bride and groom from both sides talk there together.'],
  ['🔒', 'It’s a closed, temporary group: only the two families are in it.'],
  ['💌', 'The bride and groom also get their own one-to-one chat, separate from the Common room.'],
];

/** Placeholder for the two-family group chat, built in Phase 3. */
export default function CommonRoomScreen() {
  return (
    <ScrollView contentContainerStyle={{ padding: space(5), gap: space(4) }}>
      <View style={{ alignItems: 'center', gap: space(2), marginTop: space(4) }}>
        <Text style={{ fontSize: 48 }}>🏡</Text>
        <Text style={[styles.h1, { textAlign: 'center' }]}>Common room</Text>
        <View style={{ flexDirection: 'row', justifyContent: 'center' }}>
          <Pill text="Coming soon" tone="gold" />
        </View>
      </View>
      <Text style={[styles.muted, { textAlign: 'center' }]}>
        A private group where both families get to know each other.
      </Text>
      <Card style={{ gap: space(3) }}>
        {POINTS.map(([icon, text]) => (
          <View key={text} style={{ flexDirection: 'row', gap: space(3) }}>
            <Text style={{ fontSize: 20 }}>{icon}</Text>
            <Text style={[styles.body, { flex: 1 }]}>{text}</Text>
          </View>
        ))}
      </Card>
    </ScrollView>
  );
}
