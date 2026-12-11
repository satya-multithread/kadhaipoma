import React from 'react';
import { type AstroKind, findSign } from '@/constants/astro';
import { AstroIcon } from './AstroIcon';
import { Alert, Text, View } from 'react-native';
import { space } from '@/constants/theme';
import type { Horoscope } from '@/types/domain';
import { openBirthChartPdf } from '@/services/horoscope';
import { useHoroscopeLanguage } from '@/state/language';
import { HoroscopeLanguageSwitch } from './HoroscopeLanguageSwitch';
import { Button, Card, styles } from './ui';

/** Horoscope summary, in the horoscope language (Tamil by default, with an English switch on top). */
interface HoroscopeCardProps {
  horoscope: Horoscope;
  motherTongue?: string;
  /** The profile, so its PDF can be opened in the language the switch shows. */
  profileId?: string;
}

export function HoroscopeCard({ horoscope: h, motherTongue, profileId }: HoroscopeCardProps) {
  const { t, lang } = useHoroscopeLanguage();
  const name = (kind: AstroKind, n: string) => (lang === 'ta' ? (findSign(kind, n)?.tamil ?? n) : n);
  const chart = h.birthChartPath;
  return (
    <View style={{ gap: space(2) }}>
      <HoroscopeLanguageSwitch motherTongue={motherTongue} />
      <Card style={{ gap: space(3) }}>
        <Row label={t('Rasi (moon sign)')} value={name('rasi', h.rasi)} sign={{ kind: 'rasi', name: h.rasi }} />
        <Row
          label={t('Nakshatram')}
          value={`${name('nakshatra', h.nakshatra)}, ${t('pada')} ${h.pada}`}
          sign={{ kind: 'nakshatra', name: h.nakshatra }}
        />
        <Row label={t('Lagnam')} value={name('rasi', h.lagna)} sign={{ kind: 'rasi', name: h.lagna }} />
      </Card>
      {(chart || profileId) && (
        <Button
          title={t('Birth chart (jathagam) PDF')}
          icon="document-text-outline"
          variant="ghost"
          onPress={() =>
            openBirthChartPdf(profileId ?? '', lang, chart).catch(
              (e: unknown) => Alert.alert(e instanceof Error ? e.message : String(e)),
            )
          }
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
