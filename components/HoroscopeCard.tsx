import React from 'react';
import { type AstroKind, findSign } from '@/constants/astro';
import { AstroIcon } from './AstroIcon';
import { Text, View } from 'react-native';
import { colors, space } from '@/constants/theme';
import type { Horoscope } from '@/types/domain';
import { Card, Pill, styles } from './ui';

export function HoroscopeCard({ horoscope: h }: { horoscope: Horoscope }) {
  return (
    <View style={{ gap: space(2) }}>
      <Card style={{ gap: space(3) }}>
        <Row label="Rasi (moon sign)" value={h.rasi} sign={{ kind: 'rasi', name: h.rasi }} />
        <Row label="Nakshatram" value={`${h.nakshatra}, pada ${h.pada}`} sign={{ kind: 'nakshatra', name: h.nakshatra }} />
        <Row label="Lagnam" value={h.lagna} sign={{ kind: 'rasi', name: h.lagna }} />
        {h.doshas.length > 0 && <View style={{ height: 1, backgroundColor: colors.border }} />}
        {h.doshas.map((d) => (
          <View key={d.name} style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
            <Text style={styles.body}>{d.name}</Text>
            <Pill text={d.present ? 'Present' : 'None'} tone={d.present ? 'gold' : 'green'} />
          </View>
        ))}
      </Card>
      {h.source === 'mock' && (
        <Text style={[styles.muted, { fontSize: 12 }]}>Demo values — the real astrology API isn’t connected yet.</Text>
      )}
    </View>
  );
}

interface RowProps {
  label: string;
  value: string;
  sign: { kind: AstroKind; name: string };
}

function Row({ label, value, sign }: RowProps) {
  const info = findSign(sign.kind, sign.name);
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: space(3) }}>
      <AstroIcon kind={sign.kind} name={sign.name} size={40} medallion />
      <View style={{ flex: 1 }}>
        <Text style={styles.muted}>{label}</Text>
        {info ? <Text style={[styles.caption, { fontWeight: '400' }]}>{info.symbol}</Text> : null}
      </View>
      <Text style={[styles.body, { fontWeight: '700', flexShrink: 1, textAlign: 'right' }]}>{value}</Text>
    </View>
  );
}
