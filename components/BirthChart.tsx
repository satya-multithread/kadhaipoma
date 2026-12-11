import React from 'react';
import { StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { RASI_SIGNS } from '@/constants/astro';
import { colors, fonts, radius, space } from '@/constants/theme';
import { useHoroscopeLanguage, type Lang } from '@/state/language';
import type { ChartBody, ChartPlacement } from '@/types/domain';

/**
 * The rasi and navamsa charts in the South Indian square layout, drawn from the positions the horoscope engine
 * calculated (`Horoscope.chart`). Plain views and text: no image or PDF is stored or downloaded.
 */

// Sign (0 = Mesham … 11 = Meenam) → [row, column] in the 4 x 4 South Indian grid. The signs never move.
const CELL: [number, number][] = [
  [0, 1], [0, 2], [0, 3], [1, 3], [2, 3], [3, 3], [3, 2], [3, 1], [3, 0], [2, 0], [1, 0], [0, 0],
];

const SHORT: Record<Lang, Record<ChartBody, string>> = {
  ta: {
    Lagna: 'லக்', Sun: 'சூரி', Moon: 'சந்', Mars: 'செவ்', Mercury: 'புத', Jupiter: 'குரு', Venus: 'சுக்',
    Saturn: 'சனி', Rahu: 'ராகு', Ketu: 'கேது', Maandi: 'மா',
  },
  en: {
    Lagna: 'Asc', Sun: 'Su', Moon: 'Mo', Mars: 'Ma', Mercury: 'Me', Jupiter: 'Ju', Venus: 'Ve', Saturn: 'Sa',
    Rahu: 'Ra', Ketu: 'Ke', Maandi: 'Md',
  },
};

const FULL: Record<Lang, Record<ChartBody, string>> = {
  ta: {
    Lagna: 'லக்னம்', Sun: 'சூரியன்', Moon: 'சந்திரன்', Mars: 'செவ்வாய்', Mercury: 'புதன்', Jupiter: 'குரு',
    Venus: 'சுக்கிரன்', Saturn: 'சனி', Rahu: 'ராகு', Ketu: 'கேது', Maandi: 'மாந்தி',
  },
  en: {
    Lagna: 'Lagnam', Sun: 'Sun', Moon: 'Moon', Mars: 'Mars', Mercury: 'Mercury', Jupiter: 'Jupiter', Venus: 'Venus',
    Saturn: 'Saturn', Rahu: 'Rahu', Ketu: 'Ketu', Maandi: 'Maandi',
  },
};

const RETRO: Record<Lang, string> = { ta: '(வ)', en: '(R)' };
/** Combust (asthangam), as the engine's printed chart marks it (v5.1+). */
const COMBUST: Record<Lang, string> = { ta: '(அ)', en: '(C)' };
/** Rahu and Ketu always move backwards, so a printed jathagam never marks them (வ). */
const isRetro = (p: ChartPlacement) => !!p.retro && p.body !== 'Rahu' && p.body !== 'Ketu';

/** The small marks after a body's name, for screen readers too: retrograde, then combust. */
function marks(p: ChartPlacement, lang: Lang): string[] {
  return [isRetro(p) ? RETRO[lang] : null, p.combust ? COMBUST[lang] : null].filter((m): m is string => m !== null);
}

interface BirthChartProps {
  chart: ChartPlacement[];
  /** Only the rasi chart, e.g. right after the horoscope is made at sign-up. */
  rasiOnly?: boolean;
}

/** Both charts, side by side on wide screens and one above the other on phones. */
export function BirthChart({ chart, rasiOnly }: BirthChartProps) {
  const { width } = useWindowDimensions();
  const { t } = useHoroscopeLanguage();
  const sideBySide = width >= 640;
  return (
    <View style={{ flexDirection: sideBySide ? 'row' : 'column', gap: space(4) }}>
      <ChartSquare chart={chart} kind="rasi" title={t('Rasi')} />
      {!rasiOnly && <ChartSquare chart={chart} kind="navamsa" title={t('Navamsam')} />}
    </View>
  );
}

interface ChartSquareProps {
  chart: ChartPlacement[];
  kind: 'rasi' | 'navamsa';
  title: string;
}

function ChartSquare({ chart, kind, title }: ChartSquareProps) {
  const { lang } = useHoroscopeLanguage();
  const signOf = (p: ChartPlacement) => (kind === 'rasi' ? p.sign : p.navamsa);
  const lagnaSign = chart.find((p) => p.body === 'Lagna');
  const lagna = lagnaSign ? signOf(lagnaSign) : -1;

  const cells = RASI_SIGNS.map((sign, i) => {
    // Lagnam first in its house, as on a printed jathagam.
    const here = chart.filter((p) => signOf(p) === i).sort((a, b) => Number(b.body === 'Lagna') - Number(a.body === 'Lagna'));
    const [row, col] = CELL[i];
    const label = `${lang === 'ta' ? sign.tamil : sign.name}: ${
      here.length ? here.map((p) => FULL[lang][p.body] + marks(p, lang).map((m) => ` ${m}`).join('')).join(', ') : '—'
    }`;
    return (
      <View
        key={sign.key}
        accessible
        accessibilityLabel={label}
        style={[s.cell, { top: `${row * 25}%`, left: `${col * 25}%` }, i === lagna && s.lagnaCell]}
      >
        {here.map((p) => (
          <Text
            key={p.body}
            style={[s.body, p.body === 'Lagna' && s.lagnaText, lang === 'ta' && s.bodyTa, p.minor && s.minor]}
            numberOfLines={1}
            adjustsFontSizeToFit
          >
            {SHORT[lang][p.body]}
            {isRetro(p) ? <Text style={s.retro}>{RETRO[lang]}</Text> : null}
            {p.combust ? <Text style={s.combust}>{COMBUST[lang]}</Text> : null}
          </Text>
        ))}
      </View>
    );
  });

  return (
    <View style={s.square} accessibilityLabel={title}>
      {cells}
      <View style={s.centre} pointerEvents="none">
        <Text style={s.title}>{title}</Text>
      </View>
    </View>
  );
}

const s = StyleSheet.create({
  square: {
    flex: 1,
    aspectRatio: 1,
    borderWidth: 2,
    borderColor: colors.primary,
    borderRadius: radius.sm,
    backgroundColor: colors.surface,
    overflow: 'hidden',
  },
  cell: {
    position: 'absolute',
    width: '25%',
    height: '25%',
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 2,
  },
  lagnaCell: { backgroundColor: colors.accentSoft },
  body: { fontSize: 13, lineHeight: 15, color: colors.text, textAlign: 'center' },
  bodyTa: { fontSize: 12, lineHeight: 15 },
  lagnaText: { color: colors.primary, fontWeight: '800' },
  retro: { fontSize: 10, color: colors.accentInk },
  /** Maandi: smaller and light grey, as on the printed chart. */
  minor: { fontSize: 10, lineHeight: 13, color: colors.chartMinor },
  combust: { fontSize: 10, color: colors.chartMinor },
  centre: {
    position: 'absolute',
    top: '25%',
    left: '25%',
    width: '50%',
    height: '50%',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.accentSoft,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.primary,
  },
  title: { fontFamily: fonts.displayBold, fontSize: 16, color: colors.primary },
});
