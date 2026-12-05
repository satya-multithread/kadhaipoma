import { Platform, type ViewStyle } from 'react-native';

/** Design tokens. See docs/DESIGN.md before adding or changing any. */
export const colors = {
  bg: '#FBF6EF', // ivory
  surface: '#FFFFFF',
  primary: '#A51C30', // kumkum red
  primaryDark: '#7E1424',
  primarySoft: '#FBE9EB',
  accent: '#C8922A', // marigold gold
  accentSoft: '#FBF0DA',
  accentInk: '#7D5710',
  text: '#25161A',
  muted: '#76666A',
  faint: '#A4979A',
  border: '#EFE3D8',
  botBubble: '#FFFFFF',
  userBubble: '#A51C30',
  success: '#2D7A3E',
  successSoft: '#E5F2E7',
};

export const radius = { sm: 10, md: 16, lg: 24, pill: 999 };
export const space = (n: number) => n * 4;

/** Fraunces for names and titles (loaded in app/_layout.tsx); the system font for everything else. */
export const fonts = {
  display: 'Fraunces_600SemiBold',
  displayBold: 'Fraunces_700Bold',
};

const cardShadow: ViewStyle = Platform.select<ViewStyle>({
  ios: { shadowColor: '#5A2A1E', shadowOpacity: 0.08, shadowRadius: 14, shadowOffset: { width: 0, height: 6 } },
  android: { elevation: 2 },
  default: { boxShadow: '0 6px 18px rgba(90, 42, 30, 0.08)' } as ViewStyle,
});

export const shadow = { card: cardShadow };

/** Warm gradients for the photo stand-in, picked by name so each profile keeps its own. */
export const portraitGradients: [string, string][] = [
  ['#E9B8A4', '#B5545C'],
  ['#F0CF9A', '#C07A3A'],
  ['#D8B4C4', '#8E4A68'],
  ['#C9C2A0', '#7A7A4A'],
  ['#E8C1A0', '#A0603C'],
  ['#B9C9C0', '#4F7A6A'],
];

export function gradientFor(name: string): [string, string] {
  let h = 0;
  for (const ch of name) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  return portraitGradients[h % portraitGradients.length];
}
