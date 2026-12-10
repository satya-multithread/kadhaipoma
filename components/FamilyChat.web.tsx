import React, { Suspense } from 'react';
import { ActivityIndicator } from 'react-native';
import FamilyChatClassic, { type FamilyChatProps } from '@/components/FamilyChatClassic';
import { colors, space } from '@/constants/theme';
import { chatAvailable } from '@/services/chat';

export type { FamilyChatProps };

// The CometChat React UI Kit is large, so it loads only when a conversation opens.
const FamilyChatWeb = React.lazy(() => import('./FamilyChatWeb'));

/**
 * Web: the same CometChat family group as the phones (components/FamilyChat.tsx), with CometChat's React UI Kit.
 * Demo-data mode keeps the Supabase chat (components/FamilyChatClassic.tsx).
 */
export default function FamilyChat(props: FamilyChatProps) {
  if (!chatAvailable) return <FamilyChatClassic {...props} />;
  return (
    <Suspense fallback={<ActivityIndicator color={colors.primary} style={{ marginTop: space(10) }} />}>
      <FamilyChatWeb {...props} />
    </Suspense>
  );
}
