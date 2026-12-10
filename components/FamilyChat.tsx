import type { CometChat } from '@cometchat/chat-sdk-react-native';
import { Stack, useRouter } from 'expo-router';
import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, Text, View } from 'react-native';
import { KeyboardAvoidingView } from 'react-native-keyboard-controller';
import { SafeAreaView } from 'react-native-safe-area-context';
import FamilyChatClassic, { type FamilyChatProps } from '@/components/FamilyChatClassic';
import { Button, styles } from '@/components/ui';
import { CHAT_TA } from '@/constants/chatStrings.ta';
import { colors, fonts, radius, space } from '@/constants/theme';
import { chatAvailable, openFamilyChat } from '@/services/chat';
import {
  CometChatI18nProvider,
  CometChatMessageComposer,
  CometChatMessageHeader,
  CometChatMessageList,
  CometChatThemeProvider,
} from '@/services/cometchatKit';
import { profileName } from '@/services/matches';
import { useLanguage } from '@/state/language';
import { useSession } from '@/state/session';

export type { FamilyChatProps };

/**
 * The family conversation on phones: the CometChat UI Kit (header, messages, composer) on the family group that the
 * `chat-open` Edge Function makes for an accepted invite. Both families' brides/grooms and linked family are in it,
 * never well-wishers; each person shows with their place in the family ("Sekar (Priya's father)").
 *
 * Kept to one conversation: no threads, no private side-chats, no calls, no conversation list (CLAUDE.md). Demo-data
 * mode keeps the Supabase chat (components/FamilyChatClassic.tsx).
 */
export default function FamilyChat(props: FamilyChatProps) {
  if (!chatAvailable) return <FamilyChatClassic {...props} />;
  return <CometChatFamilyChat {...props} />;
}

/** "Quiet wine" for the kit (docs/DESIGN.md, constants/theme.ts). The app is light-only. */
const chatTheme = {
  mode: 'light' as const,
  light: {
    color: {
      primary: colors.primary,
      background1: colors.surface,
      background2: colors.bg,
      background3: colors.bg,
      borderLight: colors.border,
      borderDefault: colors.border,
      textPrimary: colors.text,
      textSecondary: colors.muted,
      textTertiary: colors.faint,
      textHighlight: colors.primary,
      iconHighlight: colors.primary,
      primaryButtonBackground: colors.primary,
    },
  },
};

const translations = { ta: CHAT_TA };

function CometChatFamilyChat({ otherProfileId }: FamilyChatProps) {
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
      .catch((e: unknown) => {
        if (!live) return;
        const message = e instanceof Error ? e.message : String(e);
        setError(message);
      });
    return () => {
      live = false;
    };
  }, [userId, mine, otherProfileId, attempt]);

  const title = t('{name}’s family', { name: theirName.split(' ')[0] });
  const goBack = useCallback(() => router.back(), [router]);
  const TitleView = useMemo(
    () =>
      function Title() {
        return (
          <Text style={{ fontFamily: fonts.semibold, fontSize: 17, color: colors.text }} numberOfLines={1}>
            {title}
          </Text>
        );
      },
    [title],
  );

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
    <CometChatI18nProvider
      selectedLanguage={lang === 'ta' ? 'ta' : 'en'}
      autoDetectLanguage={false}
      translations={translations}
    >
      <CometChatThemeProvider theme={chatTheme}>
        {/* The kit's header is the header here (with "typing…"), so the stack header is hidden. */}
        <Stack.Screen options={{ headerShown: false }} />
        <SafeAreaView edges={['top', 'bottom']} style={{ flex: 1, backgroundColor: colors.surface }}>
          <KeyboardAvoidingView style={{ flex: 1, minHeight: 0 }} behavior="padding">
            <CometChatMessageHeader
              group={group}
              showBackButton
              onBack={goBack}
              TitleView={TitleView}
              hideVoiceCallButton
              hideVideoCallButton
              hideNewChatButton
              hideChatHistoryButton
            />
            <View style={{ flex: 1, minHeight: 0, backgroundColor: colors.bg }}>
              <View style={s.note}>
                <Text style={[styles.caption, { color: colors.accentInk, textAlign: 'center' }]}>
                  {t('Both families can read and write here.')}
                </Text>
              </View>
              <CometChatMessageList
                group={group}
                hideReplyInThreadOption
                hideMessagePrivatelyOption
                hideGroupActionMessages
                hideTranslateMessageOption
              />
            </View>
            <CometChatMessageComposer
              group={group}
              hidePollsAttachmentOption
              hideCollaborativeDocumentOption
              hideCollaborativeWhiteboardOption
              hideStickersButton
            />
          </KeyboardAvoidingView>
        </SafeAreaView>
      </CometChatThemeProvider>
    </CometChatI18nProvider>
  );
}

const s = {
  note: {
    alignSelf: 'center' as const,
    marginTop: space(2),
    paddingHorizontal: space(3),
    paddingVertical: space(1.5),
    borderRadius: radius.pill,
    backgroundColor: colors.accentSoft,
  },
};
