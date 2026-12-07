import { colors, fonts } from './theme';

/**
 * Stack header used across the app: white, a near-black sans title, a wine back arrow and a soft hairline under it
 * (docs/DESIGN.md). The welcome screen draws its own wine hero and hides this header.
 */
export const stackHeader = {
  headerTintColor: colors.primary,
  // Just the arrow: otherwise iOS shows the previous screen's name, which for tabs is the group name "(tabs)".
  headerBackButtonDisplayMode: 'minimal' as const,
  headerStyle: { backgroundColor: colors.surface },
  headerTitleStyle: { color: colors.text, fontFamily: fonts.semibold, fontSize: 18 },
  headerShadowVisible: true,
  contentStyle: { backgroundColor: colors.bg },
};
