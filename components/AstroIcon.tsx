import React from 'react';
import { type StyleProp, Text, type TextStyle, View } from 'react-native';
import Svg, { Circle, Path } from 'react-native-svg';
import { type AstroKind, findSign } from '@/constants/astro';
import { colors } from '@/constants/theme';
import { GLYPHS } from './astroGlyphs';
import { useT } from '@/state/language';

interface AstroIconProps {
  kind: AstroKind;
  /** The rasi or nakshatra, in any common spelling. Nothing is drawn for an unknown name. */
  name: string;
  size?: number;
  color?: string;
  /** Draws the icon inside a soft gold medallion (for headings and the horoscope card). */
  medallion?: boolean;
}

/**
 * The traditional South Indian symbol for a rasi or nakshatra (Mesham = ram, Rohini = cart…), drawn as a line icon.
 * Show it beside the name wherever a rasi or star appears. Reference: docs/ASTRO_SYMBOLS.md.
 */
export function AstroIcon({ kind, name, size = 18, color = colors.accentInk, medallion = false }: AstroIconProps) {
  const sign = findSign(kind, name);
  const glyph = sign ? GLYPHS[sign.key] : undefined;
  if (!sign || !glyph) return null;

  const icon = (
    <Svg
      width={medallion ? size * 0.62 : size}
      height={medallion ? size * 0.62 : size}
      viewBox="0 0 24 24"
      accessibilityLabel={sign.name}
    >
      <Path
        d={glyph.d}
        fill="none"
        stroke={color}
        strokeWidth={size < 24 && !medallion ? 1.8 : 1.5}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      {glyph.dots.map(([cx, cy]) => (
        <Circle key={`${cx},${cy}`} cx={cx} cy={cy} r={1} fill={color} />
      ))}
    </Svg>
  );

  if (!medallion) return icon;
  return (
    <View
      style={{
        width: size,
        height: size,
        borderRadius: size / 2,
        backgroundColor: colors.accentSoft,
        borderWidth: 1,
        borderColor: colors.accent,
        alignItems: 'center',
        justifyContent: 'center',
      }}
    >
      {icon}
    </View>
  );
}

interface RasiStarProps {
  rasi: string;
  nakshatra: string;
  /** Icon size; text follows the surrounding style. */
  size?: number;
  textStyle?: StyleProp<TextStyle>;
}

/** "Mesham rasi · Ashwini nakshatram", each name led by its icon, wrapping onto two lines when narrow. */
export function RasiStar({ rasi, nakshatra, size = 17, textStyle }: RasiStarProps) {
  const t = useT();
  return (
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', columnGap: 12, rowGap: 4 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
        <AstroIcon kind="rasi" name={rasi} size={size} />
        <Text style={textStyle}>{t('{name} rasi', { name: rasi })}</Text>
      </View>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
        <AstroIcon kind="nakshatra" name={nakshatra} size={size} />
        <Text style={textStyle}>{t('{name} nakshatram', { name: nakshatra })}</Text>
      </View>
    </View>
  );
}
