import { Ionicons } from '@expo/vector-icons';
import { Stack } from 'expo-router';
import { useHeaderHeight } from 'expo-router/react-navigation';
import React, { useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Keyboard,
  Pressable,
  ScrollView,
  type ScrollViewInstance,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { KeyboardAvoidingView } from 'react-native-keyboard-controller';
import { SafeAreaView } from 'react-native-safe-area-context';
import { styles } from '@/components/ui';
import { colors, radius, space } from '@/constants/theme';
import { listMessages, MESSAGE_MAX, sendMessage } from '@/services/conversations';
import { profileName } from '@/services/matches';
import { timeAgo } from '@/services/notifications';
import { useT } from '@/state/language';
import { useSession } from '@/state/session';
import type { ConversationMessage } from '@/types/domain';

export interface FamilyChatProps {
  /** The other family's profile. */
  otherProfileId: string;
}

/**
 * The Supabase conversation (text only): the web app, and demo-data mode on phones. Phones in Supabase mode use
 * the CometChat UI Kit instead (components/FamilyChat.tsx). Each message shows who in the family wrote it.
 */
export default function FamilyChatClassic({ otherProfileId: id }: FamilyChatProps) {
  const t = useT();
  const headerHeight = useHeaderHeight();
  const { session, activeProfile } = useSession();
  const scroll = useRef<ScrollViewInstance>(null);
  const [messages, setMessages] = useState<ConversationMessage[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [draft, setDraft] = useState('');
  const [sending, setSending] = useState(false);
  const userId = session?.userId;
  const mine = activeProfile?.id;
  const [theirName, setTheirName] = useState('');

  useEffect(() => {
    if (id)
      profileName(id)
        .then(setTheirName)
        .catch(() => setTheirName(''));
  }, [id]);

  useEffect(() => {
    if (!userId || !mine || !id) return;
    listMessages(userId, mine, id)
      .then(setMessages)
      .catch((e: unknown) => setError(e instanceof Error ? e.message : String(e)));
  }, [userId, mine, id]);

  // Keep the newest message just above the keyboard when it opens.
  useEffect(() => {
    const sub = Keyboard.addListener('keyboardDidShow', () => scroll.current?.scrollToEnd({ animated: true }));
    return () => sub.remove();
  }, []);

  async function send() {
    if (!userId || !mine || !id || !draft.trim()) return;
    setSending(true);
    try {
      const m = await sendMessage(userId, mine, id, draft);
      setMessages((ms) => [...(ms ?? []), m]);
      setDraft('');
    } catch (e) {
      Alert.alert(t('Couldn’t send'), e instanceof Error ? t(e.message) : String(e));
    } finally {
      setSending(false);
    }
  }

  const title = t('{name}’s family', { name: theirName.split(' ')[0] });

  if (error) {
    return (
      <View style={{ padding: space(5) }}>
        <Stack.Screen options={{ title }} />
        <Text style={styles.muted}>{t(error)}</Text>
      </View>
    );
  }

  return (
    <SafeAreaView edges={['bottom']} style={{ flex: 1, backgroundColor: colors.bg }}>
      <Stack.Screen options={{ title }} />
      <KeyboardAvoidingView style={{ flex: 1 }} behavior="padding" keyboardVerticalOffset={headerHeight}>
        {messages == null ? (
          <ActivityIndicator color={colors.primary} style={{ marginTop: space(10) }} />
        ) : (
          <ScrollView
            ref={scroll}
            contentContainerStyle={{ padding: space(4), gap: space(3) }}
            keyboardShouldPersistTaps="handled"
            onContentSizeChange={() => scroll.current?.scrollToEnd({ animated: false })}
          >
            <View style={s.note}>
              <Ionicons name="people-outline" size={16} color={colors.accentInk} />
              <Text style={[styles.caption, { flex: 1, color: colors.accentInk }]}>
                {t('Both families can read and write here.')}
              </Text>
            </View>
            {messages.map((m) => {
              const ours = m.fromProfileId === mine;
              return (
                <View key={m.id} style={[s.bubbleWrap, ours ? s.right : s.left]}>
                  <Text style={[styles.caption, s.who, ours && { textAlign: 'right' }]}>
                    {m.authorName} ({t(m.authorLabel)}) · {t(timeAgo(m.createdAt))}
                  </Text>
                  <View style={[s.bubble, ours ? s.ours : s.theirs]}>
                    <Text style={[styles.body, ours && { color: '#fff' }]}>{m.text}</Text>
                  </View>
                </View>
              );
            })}
          </ScrollView>
        )}
        <View style={s.composer}>
          <TextInput
            value={draft}
            onChangeText={setDraft}
            placeholder={t('Write to {name}’s family', { name: theirName.split(' ')[0] })}
            placeholderTextColor={colors.faint}
            multiline
            maxLength={MESSAGE_MAX}
            style={s.input}
            accessibilityLabel={t('Message')}
          />
          <Pressable
            onPress={send}
            disabled={sending || !draft.trim()}
            accessibilityRole="button"
            accessibilityLabel={t('Send')}
            style={({ pressed }) => [
              s.send,
              (!draft.trim() || sending) && { opacity: 0.4 },
              pressed && { opacity: 0.8 },
            ]}
          >
            {sending ? <ActivityIndicator color="#fff" /> : <Ionicons name="send" size={20} color="#fff" />}
          </Pressable>
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const s = StyleSheet.create({
  note: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space(2),
    alignSelf: 'center',
    paddingHorizontal: space(3),
    paddingVertical: space(2),
    borderRadius: radius.pill,
    backgroundColor: colors.accentSoft,
  },
  bubbleWrap: { maxWidth: '85%', gap: space(1) },
  left: { alignSelf: 'flex-start' },
  right: { alignSelf: 'flex-end' },
  who: { color: colors.muted, paddingHorizontal: space(1) },
  bubble: { paddingHorizontal: space(3.5), paddingVertical: space(2.5), borderRadius: radius.md },
  theirs: { backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border, borderTopLeftRadius: 4 },
  ours: { backgroundColor: colors.primary, borderTopRightRadius: 4 },
  composer: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: space(2),
    padding: space(3),
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.border,
    backgroundColor: colors.bg,
  },
  input: {
    flex: 1,
    minHeight: 48,
    maxHeight: 140,
    fontSize: 16,
    color: colors.text,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.md,
    paddingHorizontal: space(3.5),
    paddingTop: space(3),
    paddingBottom: space(3),
  },
  send: {
    width: 48,
    height: 48,
    borderRadius: 24,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.primary,
  },
});
