import { Ionicons } from '@expo/vector-icons';
import { useFocusEffect, useRouter } from 'expo-router';
import { setStatusBarStyle } from 'expo-status-bar';
import { LinearGradient } from 'expo-linear-gradient';
import React, { useCallback } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Button, type IconName } from '@/components/ui';
import { colors, fonts, space } from '@/constants/theme';

const POINTS: [IconName, string][] = [
  ['people-outline', 'For you, or for your son, daughter or sibling'],
  ['chatbubble-ellipses-outline', 'Set up a profile by simply chatting'],
  ['moon-outline', 'We generate the horoscope from birth details'],
  ['mail-open-outline', 'Scan a wedding invitation and meet families from your circle there'],
];

/** The first screen: Kanjeevaram wine and temple gold, like the cover of a wedding invitation. */
export default function Welcome() {
  const router = useRouter();
  // Light status bar on the wine cover only; back to dark when another screen takes focus.
  useFocusEffect(
    useCallback(() => {
      setStatusBarStyle('light');
      return () => setStatusBarStyle('dark');
    }, []),
  );
  return (
    <LinearGradient colors={['#7E2A40', '#4A1222']} start={{ x: 0, y: 0 }} end={{ x: 0.6, y: 1 }} style={{ flex: 1 }}>
      <SafeAreaView style={{ flex: 1 }}>
        <View style={{ flex: 1, padding: space(7), justifyContent: 'center' }}>
          <View style={s.seal}>
            <Text style={s.sealText}>K</Text>
          </View>
          <Text style={s.name}>Kadhaipoma</Text>
          <View style={s.rule} />
          <Text style={s.tagline}>
            Find the right match with your family, and meet at the weddings you’re already going to.
          </Text>
          <View style={{ marginTop: space(10), gap: space(5) }}>
            {POINTS.map(([icon, text]) => (
              <View key={text} style={{ flexDirection: 'row', alignItems: 'center', gap: space(4) }}>
                <Ionicons name={icon} size={20} color={colors.gold} />
                <Text style={s.point}>{text}</Text>
              </View>
            ))}
          </View>
        </View>
        <View style={{ padding: space(7), paddingTop: 0 }}>
          <Button title="Get started" variant="gold" onPress={() => router.push('/sign-in')} />
        </View>
      </SafeAreaView>
    </LinearGradient>
  );
}

const s = StyleSheet.create({
  seal: {
    width: 64,
    height: 64,
    borderRadius: 32,
    borderWidth: 1.5,
    borderColor: colors.gold,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sealText: { fontFamily: fonts.displayBold, fontSize: 36, lineHeight: 40, color: colors.gold },
  name: { fontFamily: fonts.displayBold, fontSize: 52, lineHeight: 58, color: '#FBF3E4', marginTop: space(6) },
  rule: { width: 48, height: 2, borderRadius: 1, backgroundColor: colors.gold, marginTop: space(3) },
  tagline: { fontSize: 17, lineHeight: 25, color: '#F1E4D6', marginTop: space(4) },
  point: { flex: 1, fontSize: 15, lineHeight: 21, color: '#F1E4D6' },
});
