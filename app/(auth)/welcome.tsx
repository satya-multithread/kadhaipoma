import { useRouter } from 'expo-router';
import React from 'react';
import { Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Button, styles } from '@/components/ui';
import { colors, space } from '@/constants/theme';

const POINTS: [string, string][] = [
  ['👪', 'For you, or for your son, daughter or sibling'],
  ['💬', 'Set up a profile by simply chatting'],
  ['🪔', 'We generate the horoscope from birth details'],
  ['💌', 'Scan a wedding invitation and meet families from your circle there'],
];

export default function Welcome() {
  const router = useRouter();
  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.bg }}>
      <View style={{ flex: 1, padding: space(6), justifyContent: 'center' }}>
        <Text style={{ fontSize: 44 }}>💐</Text>
        <Text style={[styles.h1, { fontSize: 34, marginTop: space(3) }]}>Kadhaipoma</Text>
        <Text style={[styles.body, { marginTop: space(3), fontSize: 17, color: colors.muted }]}>
          Find the right match with your family — and meet at the weddings you’re already going to.
        </Text>
        <View style={{ marginTop: space(8), gap: space(4) }}>
          {POINTS.map(([icon, text]) => (
            <View key={text} style={{ flexDirection: 'row', alignItems: 'center', gap: space(3) }}>
              <Text style={{ fontSize: 22 }}>{icon}</Text>
              <Text style={[styles.body, { flex: 1 }]}>{text}</Text>
            </View>
          ))}
        </View>
      </View>
      <View style={{ padding: space(6) }}>
        <Button title="Get started" onPress={() => router.push('/sign-in')} />
      </View>
    </SafeAreaView>
  );
}
