import React from 'react';
import { WebBackButton } from '@/components/WebBackButton';
import { colors, fonts } from './theme';

/**
 * The web build's stack header: the same as constants/navigation.ts (keep the two in step), plus a back arrow that
 * is always there (components/WebBackButton). A file of its own because on the web './navigation' resolves here; .ts (not .tsx) so it wins over navigation.ts.
 */
export const stackHeader = {
  headerTintColor: colors.primary,
  headerBackButtonDisplayMode: 'minimal' as const,
  headerStyle: { backgroundColor: colors.surface },
  headerTitleStyle: { color: colors.text, fontFamily: fonts.semibold, fontSize: 18 },
  headerShadowVisible: true,
  contentStyle: { backgroundColor: colors.bg },
  headerLeft: () => React.createElement(WebBackButton),
};
