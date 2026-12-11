import { Stack, useLocalSearchParams } from 'expo-router';
import React from 'react';
import { ScrollView, Text, View } from 'react-native';
import { styles } from '@/components/ui';
import { colors, fonts, space } from '@/constants/theme';
import { LEGAL, type LegalBlock, type LegalPage } from '@/constants/legal';
import { useT } from '@/state/language';

/**
 * The policy pages (constants/legal.ts): Privacy policy, Terms & conditions, Grievance & escalation, Payments &
 * refunds, Child safety. `?page=` picks one; Privacy policy when missing or unknown.
 */
export default function LegalScreen() {
  const t = useT();
  const { page } = useLocalSearchParams<{ page?: string }>();
  const doc = LEGAL[(page && page in LEGAL ? page : 'privacy') as LegalPage];
  return (
    <ScrollView contentContainerStyle={{ padding: space(4), paddingBottom: space(12), gap: space(4) }}>
      <Stack.Screen options={{ title: t(doc.title) }} />
      <View style={{ gap: space(1) }}>
        <Text accessibilityRole="header" style={styles.h1}>
          {t(doc.title)}
        </Text>
        {doc.meta ? <Text style={styles.caption}>{doc.meta}</Text> : null}
      </View>
      {doc.intro ? <Text style={styles.body}>{doc.intro}</Text> : null}
      {doc.sections.map((sec, i) => (
        <View key={sec.heading} style={{ gap: space(2) }}>
          <Text accessibilityRole="header" style={styles.h2}>
            {i + 1}. {sec.heading}
          </Text>
          {sec.body.map((b, k) => (
            <Block key={k} b={b} />
          ))}
        </View>
      ))}
    </ScrollView>
  );
}

function Block({ b }: { b: LegalBlock }) {
  if (typeof b === 'string') return <Text style={styles.body}>{b}</Text>;
  if ('bullets' in b) {
    return (
      <View style={{ gap: space(1.5) }}>
        {b.bullets.map((x) => (
          <View key={x} style={{ flexDirection: 'row', gap: space(2) }}>
            <Text style={[styles.body, { color: colors.primary }]}>•</Text>
            <Text style={[styles.body, { flex: 1 }]}>{x}</Text>
          </View>
        ))}
      </View>
    );
  }
  return (
    <View style={{ gap: space(1.5) }}>
      {b.rows.map(([k, v]) => (
        <Text key={k} style={styles.body}>
          <Text style={{ fontFamily: fonts.semibold }}>{k}: </Text>
          <Text style={v.includes('to be added') ? { color: colors.muted, fontStyle: 'italic' } : undefined}>{v}</Text>
        </Text>
      ))}
    </View>
  );
}
