import '@cometchat/chat-uikit-react/styles';
import type { CometChat } from '@cometchat/chat-sdk-javascript';
import {
  CometChatMessageComposer,
  CometChatMessageHeader,
  CometChatMessageList,
  CometChatProvider,
} from '@cometchat/chat-uikit-react';
import { Stack, useRouter } from 'expo-router';
import React, { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, Text, View } from 'react-native';
import type { FamilyChatProps } from '@/components/FamilyChatClassic';
import { Button, styles } from '@/components/ui';
import { colors, fonts, space } from '@/constants/theme';
import { openFamilyChat } from '@/services/cometchatWeb';
import { profileName } from '@/services/matches';
import { useLanguage } from '@/state/language';
import { useSession } from '@/state/session';

/**
 * Web only (loaded lazily by components/FamilyChat.web.tsx): the family conversation with CometChat's React UI Kit,
 * on the same group as the phones. Both families' brides/grooms and linked family are in it, never well-wishers;
 * each person shows with their place in the family ("Sekar (Priya's father)"), set by the chat-open function.
 * Kept to one conversation: no threads, private side-chats, calls or conversation list (CLAUDE.md).
 */

/** Mixes the wine with white, as the kit does for its own primary shades. */
function tint(hex: string, white: number): string {
  const n = parseInt(hex.slice(1), 16);
  const mix = (c: number) => Math.round(c + (255 - c) * white);
  const [r, g, b] = [(n >> 16) & 255, (n >> 8) & 255, n & 255].map(mix);
  return `#${((1 << 24) | (r << 16) | (g << 8) | b).toString(16).slice(1)}`;
}

const SHADES: [number, number][] = [
  [50, 0.96],
  [100, 0.88],
  [200, 0.77],
  [300, 0.66],
  [400, 0.55],
  [500, 0.44],
  [600, 0.33],
  [700, 0.22],
  [800, 0.11],
];

// "Quiet wine" (docs/DESIGN.md, constants/theme.ts) over the kit's colours. The kit's styles sit in a CSS layer, so
// these plain rules win. Scoped to this screen.
const THEME_CSS = `
/* The kit's wrapper fills the screen, so the message box sits at the bottom. */
.kp-family-chat > .cometchat {
  flex: 1;
  min-height: 0;
  display: flex;
  flex-direction: column;
}
.kp-family-chat > .cometchat > div {
  flex: 1;
}
.kp-family-chat .cometchat {
  --cometchat-primary-color: ${colors.primary};
  ${SHADES.map(([k, w]) => `--cometchat-extended-primary-color-${k}: ${tint(colors.primary, w)};`).join('\n  ')}
  --cometchat-extended-primary-color-900: ${colors.primaryDark};
  --cometchat-background-color-01: ${colors.surface};
  --cometchat-background-color-02: ${colors.bg};
  --cometchat-background-color-03: ${colors.bg};
  --cometchat-border-color-light: ${colors.border};
  --cometchat-border-color-default: ${colors.border};
  --cometchat-border-color-highlight: ${colors.primary};
  --cometchat-text-color-primary: ${colors.text};
  --cometchat-text-color-secondary: ${colors.muted};
  --cometchat-text-color-tertiary: ${colors.faint};
  --cometchat-text-color-highlight: ${colors.primary};
  --cometchat-icon-color-highlight: ${colors.primary};
  --cometchat-primary-button-background: ${colors.primary};
  /* The phone's own font for messages, as in the rest of the app (and Tamil is built in). */
  --cometchat-font-family: system-ui, -apple-system, 'Segoe UI', Roboto, 'Noto Sans Tamil', sans-serif;
}
.kp-family-chat .kp-title {
  font-family: ${fonts.semibold}, system-ui, sans-serif;
  font-size: 17px;
  color: ${colors.text};
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
`;

export default function FamilyChatWeb({ otherProfileId }: FamilyChatProps) {
  const router = useRouter();
  const { lang, t } = useLanguage();
  const { session, activeProfile } = useSession();
  const userId = session?.userId;
  const mine = activeProfile?.id;
  const [group, setGroup] = useState<CometChat.Group | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [theirName, setTheirName] = useState('');
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    if (otherProfileId)
      profileName(otherProfileId)
        .then(setTheirName)
        .catch(() => setTheirName(''));
  }, [otherProfileId]);

  useEffect(() => {
    if (!userId || !mine || !otherProfileId) return;
    let live = true;
    openFamilyChat(userId, mine, otherProfileId)
      .then((g) => live && setGroup(g))
      .catch((e: unknown) => live && setError(e instanceof Error ? e.message : String(e)));
    return () => {
      live = false;
    };
  }, [userId, mine, otherProfileId, attempt]);

  const title = t('{name}’s family', { name: theirName.split(' ')[0] });
  // A browser tab can open here with nothing behind it (a refresh or a shared link): then go to the start.
  const goBack = useCallback(() => (router.canGoBack() ? router.back() : router.replace('/')), [router]);

  if (error || !group) {
    return (
      <View style={{ flex: 1, backgroundColor: colors.bg }}>
        <Stack.Screen options={{ title }} />
        {error ? (
          <View style={{ padding: space(5), gap: space(4) }}>
            <Text style={styles.muted}>{t(error)}</Text>
            <Button
              title={t('Try again')}
              variant="secondary"
              onPress={() => {
                setError(null);
                setAttempt((n) => n + 1);
              }}
            />
          </View>
        ) : (
          <ActivityIndicator color={colors.primary} style={{ marginTop: space(10) }} />
        )}
      </View>
    );
  }

  return (
    <View style={{ flex: 1, minHeight: 0, backgroundColor: colors.bg }}>
      {/* The kit's header is the header here (with "typing…"), so the stack header is hidden. */}
      <Stack.Screen options={{ headerShown: false }} />
      <style>{THEME_CSS}</style>
      <div className="kp-family-chat" style={{ display: 'flex', flexDirection: 'column', flex: 1, minHeight: 0 }}>
        <CometChatProvider locale={lang === 'ta' ? 'ta' : 'en-us'} config={{ hideUserStatus: true }}>
          <div style={{ display: 'flex', flexDirection: 'column', height: '100%', minHeight: 0 }}>
            <CometChatMessageHeader
              group={group}
              onBack={goBack}
              titleView={<span className="kp-title">{title}</span>}
              hideVoiceCallButton
              hideVideoCallButton
              hideUserStatus
            />
            <div
              style={{
                alignSelf: 'center',
                margin: `${space(2)}px 0`,
                padding: `${space(1.5)}px ${space(3)}px`,
                borderRadius: 999,
                background: colors.accentSoft,
                color: colors.accentInk,
                fontSize: 13,
              }}
            >
              {t('Both families can read and write here.')}
            </div>
            <div style={{ flex: 1, minHeight: 0, display: 'flex', flexDirection: 'column' }}>
              <CometChatMessageList
                group={group}
                hideReplyInThreadOption
                hideThreadSubscriptionOption
                hideMessagePrivatelyOption
                hideGroupActionMessages
                hideTranslateMessageOption
              />
            </div>
            <CometChatMessageComposer
              group={group}
              hideStickersButton
              hideAIButton
              hideAttachmentOptions={{ polls: true, collaborativeDocument: true, collaborativeWhiteboard: true }}
            />
          </div>
        </CometChatProvider>
      </div>
    </View>
  );
}
