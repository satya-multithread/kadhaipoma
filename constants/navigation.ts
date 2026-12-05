import { colors, fonts } from './theme';

/** Stack header used across the app: Kanjeevaram wine with an ivory serif title and gold back arrow. */
export const wineHeader = {
  headerTintColor: colors.gold,
  headerStyle: { backgroundColor: colors.primary },
  headerTitleStyle: { color: colors.ivory, fontFamily: fonts.displayBold, fontSize: 21 },
  headerShadowVisible: false,
  contentStyle: { backgroundColor: colors.bg },
};
