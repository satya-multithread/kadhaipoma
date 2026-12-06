import { colors, fonts } from './theme';

/** Stack header used across the app: Kanjeevaram wine with an ivory serif title and gold back arrow. */
export const wineHeader = {
  headerTintColor: colors.gold,
  // Just the arrow: otherwise iOS shows the previous screen's name, which for tabs is the group name "(tabs)".
  headerBackButtonDisplayMode: 'minimal' as const,
  headerStyle: { backgroundColor: colors.primary },
  headerTitleStyle: { color: colors.ivory, fontFamily: fonts.displayBold, fontSize: 21 },
  headerShadowVisible: false,
  contentStyle: { backgroundColor: colors.bg },
};
