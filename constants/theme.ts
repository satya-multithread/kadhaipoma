import { Platform, type ViewStyle } from 'react-native';

/**
 * "Kanjeevaram & temple gold": deep silk wine, antique gold and pearl ivory. Chosen with the UI UX Pro Max skill's
 * luxury guidance (one dark primary, one muted gold accent, warm neutrals), adapted to a Tamil wedding.
 * See docs/DESIGN.md before adding or changing any token.
 */
export const colors = {
  bg: '#FAF7F2', // pearl ivory
  surface: '#FFFFFF',
  primary: '#6B1E33', // Kanjeevaram wine
  primaryDark: '#4A1222',
  primarySoft: '#F4E8EB',
  accent: '#B08A3E', // antique temple gold (decorative: lines, icons, badges)
  accentSoft: '#F6EFE0',
  accentInk: '#7A5A1C', // gold for text on light backgrounds (passes 4.5:1)
  gold: '#E3C27A', // light gold for text and lines on the wine background
  ivory: '#FBF3E4', // titles on wine
  ivorySoft: '#F1E4D6', // body text on wine (passes 4.5:1)
  text: '#211A17',
  muted: '#6E645E',
  faint: '#A1978F',
  border: '#E8E0D4',
  botBubble: '#FFFFFF',
  userBubble: '#6B1E33',
  success: '#3B7650',
  successSoft: '#E7F1EA',
  danger: '#B3261E', // a required step that's missing (text and borders)
  verified: '#2F6DB5', // the verified tick only: a calm blue people already read as "verified"
};

export const radius = { sm: 10, md: 16, lg: 24, pill: 999 };
export const space = (n: number) => n * 4;

/** Cormorant Garamond for names and titles (loaded in app/_layout.tsx); the system font for everything else. */
export const fonts = {
  display: 'CormorantGaramond_600SemiBold',
  displayBold: 'CormorantGaramond_700Bold',
};

const cardShadow: ViewStyle = Platform.select<ViewStyle>({
  ios: { shadowColor: '#3A1A12', shadowOpacity: 0.07, shadowRadius: 14, shadowOffset: { width: 0, height: 6 } },
  android: { elevation: 2 },
  default: { boxShadow: '0 6px 18px rgba(90, 42, 30, 0.08)' } as ViewStyle,
});

export const shadow = { card: cardShadow };

/** Jewel-tone gradients for the photo stand-in (silk wine, peacock, emerald, sandalwood...), picked by name. */
export const portraitGradients: [string, string][] = [
  ['#8C3A4E', '#4A1222'], // wine
  ['#2F6B6E', '#173A3D'], // peacock
  ['#4E6B4A', '#25381F'], // emerald leaf
  ['#A27B4C', '#5E4224'], // sandalwood
  ['#6E4A6B', '#3A2338'], // plum silk
  ['#9A5B3C', '#53291A'], // copper
];

/** The wine gradient for signature surfaces: the welcome screen, tab headers, Kalyana Virunthu. */
export const wineGradient: [string, string] = ['#7E2A40', '#4A1222'];

export function gradientFor(name: string): [string, string] {
  let h = 0;
  for (const ch of name) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  return portraitGradients[h % portraitGradients.length];
}
