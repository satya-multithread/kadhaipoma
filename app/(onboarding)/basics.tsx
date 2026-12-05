import { useRouter } from 'expo-router';
import React, { useEffect, useRef, useState } from 'react';
import { Keyboard, Pressable, ScrollView, ScrollViewInstance, StyleSheet, Text, TextInput, View } from 'react-native';
import { useHeaderHeight } from 'expo-router/react-navigation';
import { KeyboardAvoidingView } from 'react-native-keyboard-controller';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Button } from '@/components/ui';
import { colors, radius, space } from '@/constants/theme';
import { BOT_INTRO, BOT_OUTRO, BOT_STEPS, nextStepIndex, type OnboardingAnswers } from '@/services/onboardingScript';
import { createAccountAndProfile } from '@/services/profiles';
import { useSession } from '@/state/session';
import { onboardingBasicsSchema } from '@/types/schemas';

interface Msg {
  id: string;
  from: 'bot' | 'user';
  text: string;
}

let nextMsgId = 0;
const msg = (from: Msg['from'], text: string): Msg => ({
  id: String(nextMsgId++),
  from,
  text,
});

export default function BasicsChat() {
  const router = useRouter();
  const { session, refresh } = useSession();
  const [answers, setAnswers] = useState<OnboardingAnswers>({});
  const [stepIndex, setStepIndex] = useState(0);
  const [messages, setMessages] = useState<Msg[]>(() => [
    ...BOT_INTRO.map((t) => msg('bot', t)),
    msg('bot', BOT_STEPS[0].ask({})),
  ]);
  const [draft, setDraft] = useState('');
  const [picked, setPicked] = useState<string[]>([]);
  const [typing, setTyping] = useState(false);
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);
  const scroll = useRef<ScrollViewInstance>(null);
  const headerHeight = useHeaderHeight();

  const done = stepIndex >= BOT_STEPS.length;
  const step = done ? undefined : BOT_STEPS[stepIndex];
  const progress = Math.min(stepIndex, BOT_STEPS.length) / BOT_STEPS.length;

  useEffect(() => {
    const t = setTimeout(() => scroll.current?.scrollToEnd({ animated: true }), 50);
    return () => clearTimeout(t);
  }, [messages, typing]);

  // When the keyboard opens, keep the latest question and the answer box together just above it.
  useEffect(() => {
    const sub = Keyboard.addListener('keyboardDidShow', () => scroll.current?.scrollToEnd({ animated: true }));
    return () => sub.remove();
  }, []);

  // Multi-select steps open with their preselected chips (e.g. the mother tongue).
  useEffect(() => {
    setPicked(step?.input === 'multi' && step.preselect ? step.preselect(answers) : []);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [stepIndex]);

  function answer(value: string | string[], label?: string) {
    if (!step || typing) return;
    const result = step.apply(answers, value);
    if ('error' in result) {
      setMessages((m) => [...m, msg('bot', result.error)]);
      return;
    }
    const next = result.answers;
    const shownText = result.shown ?? label ?? (Array.isArray(value) ? value.join(', ') : value);
    setAnswers(next);
    setMessages((m) => [...m, msg('user', shownText || 'Skip')]);
    setDraft('');
    setTyping(true);

    // A small pause so it feels like a conversation, not a form.
    setTimeout(() => {
      const ack = step.ack?.(next);
      const ni = nextStepIndex(stepIndex + 1, next);
      const following = BOT_STEPS[ni];
      setMessages((m) => [
        ...m,
        ...(ack ? [msg('bot', ack)] : []),
        ...(following ? [msg('bot', following.ask(next))] : BOT_OUTRO.map((t) => msg('bot', t))),
      ]);
      setStepIndex(ni);
      setTyping(false);
      if (!following) save(next);
    }, 500);
  }

  async function save(a: OnboardingAnswers) {
    if (!session) return;
    const parsed = onboardingBasicsSchema.safeParse(a);
    if (!parsed.success) {
      setSaveError('Something was missed. Please restart the chat.');
      return;
    }
    setSaving(true);
    setSaveError(null);
    try {
      await createAccountAndProfile(session.userId, parsed.data);
      await refresh();
      setSaved(true);
    } catch (e) {
      setSaveError(e instanceof Error ? e.message : String(e));
    } finally {
      setSaving(false);
    }
  }

  const sendDraft = () => draft.trim() && answer(draft.trim());

  return (
    <SafeAreaView edges={['bottom']} style={{ flex: 1, backgroundColor: colors.bg }}>
      <KeyboardAvoidingView style={{ flex: 1 }} behavior="padding" keyboardVerticalOffset={headerHeight}>
        <View style={s.progressTrack}>
          <View style={[s.progressFill, { width: `${progress * 100}%` }]} />
        </View>

        <ScrollView
          ref={scroll}
          contentContainerStyle={{ padding: space(4), gap: space(2) }}
          keyboardShouldPersistTaps="handled"
          onContentSizeChange={() => scroll.current?.scrollToEnd({ animated: true })}
        >
          {messages.map((m) => (
            <View key={m.id} style={[s.bubble, m.from === 'bot' ? s.bot : s.user]}>
              <Text style={[s.text, m.from === 'user' && { color: '#fff' }]}>{m.text}</Text>
            </View>
          ))}
          {typing && (
            <View style={[s.bubble, s.bot]}>
              <Text style={[s.text, { color: colors.muted }]}>typing…</Text>
            </View>
          )}
        </ScrollView>

        <View style={s.composer}>
          {done ? (
            <View style={{ gap: space(2) }}>
              {saveError ? <Text style={{ color: colors.primary }}>{saveError}</Text> : null}
              <Button
                title="Add birth details →"
                onPress={() => router.replace('/birth')}
                loading={saving}
                disabled={!saved}
              />
            </View>
          ) : step?.input === 'single' ? (
            <View style={s.chips}>
              {step.options?.(answers).map((o) => (
                <Chip key={o.value} label={o.label} onPress={() => answer(o.value, o.label)} disabled={typing} />
              ))}
            </View>
          ) : step?.input === 'multi' ? (
            <View style={{ gap: space(3) }}>
              <View style={s.chips}>
                {step.options?.(answers).map((o) => (
                  <Chip
                    key={o.value}
                    label={o.label}
                    selected={picked.includes(o.value)}
                    onPress={() =>
                      setPicked((p) => (p.includes(o.value) ? p.filter((x) => x !== o.value) : [...p, o.value]))
                    }
                  />
                ))}
              </View>
              <Button
                title={`Done${picked.length ? ` (${picked.length})` : ''}`}
                onPress={() => answer(picked)}
                disabled={!picked.length || typing}
              />
            </View>
          ) : (
            <View style={{ gap: space(2) }}>
              {!!step?.options?.(answers).length && (
                <View style={s.chips}>
                  {step.options(answers).map((o) => (
                    <Chip
                      key={o.value}
                      label={o.label}
                      small
                      onPress={() => answer(o.value, o.label)}
                      disabled={typing}
                    />
                  ))}
                </View>
              )}
              <View
                style={{
                  flexDirection: 'row',
                  gap: space(2),
                  alignItems: 'center',
                }}
              >
                <TextInput
                  key={step?.id}
                  value={draft}
                  onChangeText={setDraft}
                  placeholder={step?.placeholder ?? 'Type your answer'}
                  placeholderTextColor={colors.muted}
                  style={s.input}
                  returnKeyType="send"
                  onSubmitEditing={sendDraft}
                  keyboardType={step?.keyboard === 'number-pad' ? 'number-pad' : 'default'}
                  autoFocus
                  accessibilityLabel="Your answer"
                />
                {step?.optional && !draft.trim() ? (
                  <Pressable onPress={() => answer('', 'Skip')} style={s.sendBtn} accessibilityRole="button">
                    <Text style={s.sendText}>Skip</Text>
                  </Pressable>
                ) : (
                  <Pressable
                    onPress={sendDraft}
                    style={[s.sendBtn, !draft.trim() && { opacity: 0.4 }]}
                    accessibilityRole="button"
                  >
                    <Text style={s.sendText}>Send</Text>
                  </Pressable>
                )}
              </View>
            </View>
          )}
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

function Chip({
  label,
  onPress,
  selected,
  disabled,
  small,
}: {
  label: string;
  onPress: () => void;
  selected?: boolean;
  disabled?: boolean;
  small?: boolean;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ selected: !!selected, disabled: !!disabled }}
      onPress={onPress}
      disabled={disabled}
      style={[s.chip, small && s.chipSmall, selected && s.chipSelected]}
    >
      <Text style={[s.chipText, small && { fontSize: 13 }, selected && { color: '#fff' }]}>
        {selected ? '✓ ' : ''}
        {label}
      </Text>
    </Pressable>
  );
}

const s = StyleSheet.create({
  progressTrack: { height: 4, backgroundColor: colors.border },
  progressFill: { height: 4, backgroundColor: colors.accent },
  bubble: {
    maxWidth: '82%',
    paddingVertical: space(2.5),
    paddingHorizontal: space(3.5),
    borderRadius: radius.lg,
  },
  bot: {
    alignSelf: 'flex-start',
    backgroundColor: colors.botBubble,
    borderBottomLeftRadius: 6,
    borderWidth: 1,
    borderColor: colors.border,
  },
  user: {
    alignSelf: 'flex-end',
    backgroundColor: colors.userBubble,
    borderBottomRightRadius: 6,
  },
  text: { fontSize: 15.5, lineHeight: 21, color: colors.text },
  composer: {
    padding: space(3),
    borderTopWidth: 1,
    borderTopColor: colors.border,
    backgroundColor: colors.surface,
  },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: space(2) },
  chip: {
    paddingVertical: space(2.5),
    paddingHorizontal: space(4),
    borderRadius: 999,
    borderWidth: 1.5,
    borderColor: colors.primary,
  },
  chipSmall: { paddingVertical: space(1.5), paddingHorizontal: space(3) },
  chipSelected: { backgroundColor: colors.primary },
  chipText: { color: colors.primary, fontWeight: '600', fontSize: 15 },
  input: {
    flex: 1,
    backgroundColor: colors.bg,
    borderRadius: 999,
    paddingHorizontal: space(4),
    paddingVertical: space(3),
    fontSize: 16,
    color: colors.text,
  },
  sendBtn: {
    backgroundColor: colors.primary,
    borderRadius: 999,
    paddingHorizontal: space(4),
    paddingVertical: space(3),
  },
  sendText: { color: '#fff', fontWeight: '700' },
});
