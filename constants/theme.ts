import { Platform, type ViewStyle } from 'react-native';

/**
 * "Quiet wine": warm off-white screens, pure white cards with soft hairlines, near-black text, and Kanjeevaram wine
 * as the one strong colour (main buttons, active tab, links, icons). Gold is a small accent only (porutham, verified-
 * adjacent highlights) and the wine/gold pair is kept for the signature surfaces: welcome and Kalyana Virunthu.
 * Refreshed 2026-12-07 (founder: "elegant and minimalistic"). See docs/DESIGN.md before adding or changing a token.
 */
export const colors = {
  bg: '#FAF8F6', // warm off-white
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
  text: '#1F1A1C', // near-black, a touch of wine
  muted: '#6B6266', // warm grey (passes 4.5:1 on white and bg)
  faint: '#9E9497',
  /** Light smoke grey the horoscope engine uses for minor bodies (Maandi) and combust marks in charts. */
  chartMinor: '#a3a3a3',
  border: '#EEE9E4', // soft hairline for cards, inputs, headers and the tab bar
  primaryTint: 'rgba(107,30,51,0.06)', // wine at 6%: quiet chips and icon buttons
  botBubble: '#FFFFFF',
  userBubble: '#6B1E33',
  success: '#3B7650',
  successSoft: '#E7F1EA',
  danger: '#B3261E', // a required step that's missing (text and borders)
  verified: '#2F6DB5', // the verified tick only: a calm blue people already read as "verified"
};

/** sm: inputs and buttons; md: cards; lg: sheets and hero blocks; pill: chips. */
export const radius = { sm: 12, md: 16, lg: 24, pill: 999 };
export const space = (n: number) => n * 4;

/**
 * Plus Jakarta Sans for titles, names and headings (loaded in app/_layout.tsx); the phone's own font for body text,
 * which reads best for parents at any text size and has Tamil built in (Tamil in a heading falls back to it too).
 * Cormorant Garamond only for the wordmark and the signature moments (welcome, Kalyana Virunthu, "Married").
 * Never set fontWeight on these families: the weight is in the name (Android picks the wrong face otherwise).
 */
export const fonts = {
  display: 'PlusJakartaSans_700Bold',
  displayBold: 'PlusJakartaSans_700Bold',
  semibold: 'PlusJakartaSans_600SemiBold',
  medium: 'PlusJakartaSans_500Medium',
  brand: 'CormorantGaramond_700Bold',
};

const cardShadow: ViewStyle = Platform.select<ViewStyle>({
  ios: { shadowColor: '#3A1A22', shadowOpacity: 0.04, shadowRadius: 10, shadowOffset: { width: 0, height: 3 } },
  android: { elevation: 1 },
  default: { boxShadow: '0 3px 12px rgba(58, 26, 34, 0.05)' } as ViewStyle,
});

export const shadow = { card: cardShadow };

/**
 * The photo stand-in (founder, 2026-12-07: the dark ones were "hitting the eye"): very pale, warm tints, picked by
 * name so people look a little different. The initial sits on it in `placeholderInk`, the lock and words in grey.
 */
export const portraitGradients: [string, string][] = [
  ['#F6EEF0', '#F0E4E8'], // pale wine
  ['#F4EEE9', '#EDE4DC'], // sandalwood
  ['#EFF3F1', '#E5ECE8'], // pale leaf
  ['#F2EEF4', '#E9E3EE'], // pale plum
  ['#F6F0E8', '#EFE6D8'], // pale turmeric
  ['#EEF1F4', '#E3E8EE'], // pale sky
];

/** The initial on a photo stand-in: wine, softened. */
export const placeholderInk = 'rgba(107,30,51,0.38)';

/** The wine gradient for the welcome screen's signature moments. */
export const wineGradient: [string, string] = ['#7E2A40', '#4A1222'];

/**
 * Kalyana Virunthu's own dark block, set apart from the pale app around it: deep wine into near-black, with ivory
 * text and gold accents (founder, 2026-12-07).
 */
export const virunthuGradient: [string, string, string] = ['#4A1424', '#26090F', '#120507'];

export function gradientFor(name: string): [string, string] {
  let h = 0;
  for (const ch of name) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  return portraitGradients[h % portraitGradients.length];
}
