import React from 'react';
import type { AstroKind } from '@/constants/astro';
import { AstroIcon } from './AstroIcon';
import { Alert, Text, View } from 'react-native';
import { colors, space } from '@/constants/theme';
import type { Horoscope } from '@/types/domain';
import { openReport } from '@/services/horoscope';
import { useT } from '@/state/language';
import { Button, Card, Pill, styles } from './ui';

export function HoroscopeCard({ horoscope: h }: { horoscope: Horoscope }) {
  const t = useT();
  const chart = h.birthChartPath;
  return (
    <View style={{ gap: space(2) }}>
      <Card style={{ gap: space(3) }}>
        <Row label={t('Rasi (moon sign)')} value={h.rasi} sign={{ kind: 'rasi', name: h.rasi }} />
        <Row label={t('Nakshatram')} value={`${h.nakshatra}, ${t('pada')} ${h.pada}`} sign={{ kind: 'nakshatra', name: h.nakshatra }} />
        <Row label={t('Lagnam')} value={h.lagna} sign={{ kind: 'rasi', name: h.lagna }} />
        {h.doshas.length > 0 && <View style={{ height: 1, backgroundColor: colors.border }} />}
        {h.doshas.map((d) => (
          <View key={d.name} style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
            <Text style={styles.body}>{t(d.name)}</Text>
            <Pill text={t(d.present ? 'Present' : 'None')} tone={d.present ? 'gold' : 'green'} />
          </View>
        ))}
      </Card>
      {chart && (
        <Button
          title={t('Birth chart (jathagam) PDF')}
          icon="document-text-outline"
          variant="ghost"
          onPress={() => openReport(chart).catch((e: unknown) => Alert.alert(e instanceof Error ? e.message : String(e)))}
        />
      )}
      {h.source === 'mock' && (
        <Text style={[styles.muted, { fontSize: 13 }]}>Demo values — the real astrology API isn’t connected yet.</Text>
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
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: space(3) }}>
      <AstroIcon kind={sign.kind} name={sign.name} size={40} medallion />
      <Text style={[styles.muted, { flex: 1 }]}>{label}</Text>
      <Text style={[styles.body, { fontWeight: '700', flexShrink: 1, textAlign: 'right' }]}>{value}</Text>
    </View>
  );
}
