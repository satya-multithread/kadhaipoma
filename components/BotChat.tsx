import React, { useEffect, useRef, useState } from 'react';
import { Keyboard, Pressable, ScrollView, ScrollViewInstance, StyleSheet, Text, TextInput, View } from 'react-native';
import { useHeaderHeight } from 'expo-router/react-navigation';
import { KeyboardAvoidingView } from 'react-native-keyboard-controller';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Button } from '@/components/ui';
import { colors, radius, space } from '@/constants/theme';
import { Ionicons } from '@expo/vector-icons';
import { type ChatAnswer, clearChatDraft, loadChatDraft, saveChatDraft } from '@/services/chatDrafts';
import type { BotStep, OnboardingAnswers } from '@/services/onboardingScript';
import { useLanguage } from '@/state/language';

interface Msg {
  id: string;
  from: 'bot' | 'user';
  text: string;
  /** For a user's answer: the step it answers, so tapping it lets them change it. */
  stepId?: string;
}

interface BotChatProps {
  steps: BotStep[];
  intro: string[];
  outro: string[];
  /** What's already known, e.g. the name, so the wording fits ("Where does Meena work?"). */
  initialAnswers?: OnboardingAnswers;
  /** Saves progress under this key after every answer, so leaving halfway resumes (services/chatDrafts.ts). */
  draftKey?: string;
  /** Saves the answers when they tap the done button. Throw to show the error. */
  onComplete: (answers: OnboardingAnswers) => Promise<void>;
  /** The button under the chat once it's saved. */
  doneTitle: string;
  onDone: () => void;
}

/**
 * The onboarding bot's chat: asks `steps` one at a time with chips or a text box. At the end they can still
 * check and change answers; the done button saves, then calls `onDone`.
 * Used at sign-up (the few start questions) and by "Finish the profile" (the rest).
 *
 * The conversation on screen is rebuilt from the answers, so:
 *   - tapping any earlier answer changes just that answer, then carries on from where they were;
 *   - progress is saved after every answer and comes back if they leave and return (`draftKey`).
 */
export function BotChat({
  steps,
  intro,
  outro,
  initialAnswers = {},
  draftKey,
  onComplete,
  doneTitle,
  onDone,
}: BotChatProps) {
  const { lang, t } = useLanguage();
  const [resumed] = useState(() => (draftKey ? loadChatDraft(draftKey) : null));
  const [answers, setAnswers] = useState<OnboardingAnswers>(() => ({ ...initialAnswers, ...resumed?.answers }));
  const [answered, setAnswered] = useState<Record<string, ChatAnswer>>(() => resumed?.answered ?? {});
  /** The earlier answer being changed, if any. */
  const [editing, setEditing] = useState<string | null>(null);
  /** A one-off line from the bot under the question: an answer that didn't fit, or "Updated". */
  const [notice, setNotice] = useState<string | null>(null);
  const [draft, setDraft] = useState('');
  const [picked, setPicked] = useState<string[]>(() => {
    const a = { ...initialAnswers, ...resumed?.answers };
    const first = steps.find((st) => (!st.when || st.when(a)) && !resumed?.answered[st.id]);
    return first?.input === 'multi' ? (first.preselect?.(a) ?? []) : [];
  });
  const [typing, setTyping] = useState(false);
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);
  const scroll = useRef<ScrollViewInstance>(null);
  const headerHeight = useHeaderHeight();

  const applies = (st: BotStep, a: OnboardingAnswers) => !st.when || st.when(a);
  /** The first question that applies and isn't answered yet; steps.length when all are done. */
  const nextIndex = steps.findIndex((st) => applies(st, answers) && !answered[st.id]);
  const done = nextIndex === -1 && !editing;
  const step = editing ? steps.find((st) => st.id === editing) : done ? undefined : steps[nextIndex];
  const applicable = steps.filter((st) => applies(st, answers));
  const progress = applicable.filter((st) => answered[st.id]).length / Math.max(applicable.length, 1);
  const locked = saving || saved;

  // The conversation, rebuilt from the answers in question order.
  const messages: Msg[] = [];
  intro.forEach((line, i) => messages.push({ id: `intro${i}`, from: 'bot', text: line }));
  if (resumed && Object.keys(resumed.answered).length > 0) {
    messages.push({ id: 'resumed', from: 'bot', text: t('Welcome back. Carrying on where you left off.') });
  }
  for (const st of steps) {
    const a = answered[st.id];
    if (!a || !applies(st, answers)) continue;
    messages.push({ id: `q-${st.id}`, from: 'bot', text: st.ask(answers, lang) });
    messages.push({ id: `a-${st.id}`, from: 'user', text: a.shown ? t(a.shown) : t('Skip'), stepId: st.id });
    const ack = st.ack?.(answers, lang);
    if (ack) messages.push({ id: `ack-${st.id}`, from: 'bot', text: ack });
  }
  if (editing && step) {
    messages.push({ id: 'edit', from: 'bot', text: `${t('Change your answer:')} ${step.ask(answers, lang)}` });
  } else if (step) {
    messages.push({ id: `q-${step.id}`, from: 'bot', text: step.ask(answers, lang) });
  } else {
    outro.forEach((line, i) => messages.push({ id: `outro${i}`, from: 'bot', text: line }));
  }
  if (notice) messages.push({ id: 'notice', from: 'bot', text: notice });

  useEffect(() => {
    const timer = setTimeout(() => scroll.current?.scrollToEnd({ animated: true }), 50);
    return () => clearTimeout(timer);
  }, [answered, editing, notice, typing]);

  // When the keyboard opens, keep the latest question and the answer box together just above it.
  useEffect(() => {
    const sub = Keyboard.addListener('keyboardDidShow', () => scroll.current?.scrollToEnd({ animated: true }));
    return () => sub.remove();
  }, []);

  // Save progress after every answer.
  useEffect(() => {
    if (draftKey && !saved) saveChatDraft(draftKey, { answers, answered });
  }, [draftKey, answers, answered, saved]);

  /** Opens `st` with its starting chips, or with the earlier answer when they're changing it. */
  function prepare(st: BotStep | undefined, a: OnboardingAnswers, before?: string | string[]) {
    setPicked(st?.input === 'multi' ? (Array.isArray(before) ? before : (st.preselect?.(a) ?? [])) : []);
    setDraft(st?.input === 'text' && typeof before === 'string' ? before : '');
  }

  function answer(value: string | string[], label?: string) {
    if (!step || typing) return;
    const result = step.apply(answers, value, lang);
    if ('error' in result) {
      if (result.answers) setAnswers(result.answers);
      setNotice(t(result.error));
      return;
    }
    const shown = result.shown ?? label ?? (Array.isArray(value) ? value.join(', ') : value);
    const wasEditing = editing;
    setNotice(wasEditing ? t('Updated.') : null);
    const nextAnswered = { ...answered, [step.id]: { raw: value, shown } };
    // A changed answer re-asks the steps that depend on it (e.g. elder/younger after the brother count).
    const before = answered[step.id]?.raw;
    if (before !== undefined && JSON.stringify(before) !== JSON.stringify(value)) {
      for (const id of step.resets ?? []) delete nextAnswered[id];
    }
    setAnswers(result.answers);
    setAnswered(nextAnswered);
    setEditing(null);
    prepare(
      steps.find((st) => applies(st, result.answers) && !nextAnswered[st.id]),
      result.answers,
    );
    // A small pause so it feels like a conversation, not a form.
    setTyping(true);
    setTimeout(() => setTyping(false), 450);
  }

  function startEditing(id: string) {
    if (locked || typing) return;
    setNotice(null);
    setEditing(id);
    prepare(
      steps.find((st) => st.id === id),
      answers,
      answered[id]?.raw,
    );
  }

  async function save(a: OnboardingAnswers) {
    setSaving(true);
    setSaveError(null);
    try {
      await onComplete(a);
      if (draftKey) clearChatDraft(draftKey);
      setSaved(true);
      onDone();
    } catch (e) {
      setSaveError(e instanceof Error ? e.message : String(e));
    } finally {
      setSaving(false);
    }
  }

  const sendDraft = () => draft.trim() && answer(draft.trim());
  const canChange = Object.keys(answered).length > 0 && !locked;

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
          {messages.map((m) =>
            m.from === 'user' && m.stepId ? (
              <Pressable
                key={m.id}
                onPress={() => startEditing(m.stepId!)}
                disabled={locked}
                accessibilityRole="button"
                accessibilityLabel={`${m.text}. ${t('Tap to change')}`}
                style={[s.bubble, s.user, editing === m.stepId && s.userEditing]}
              >
                <Text style={[s.text, { color: '#fff' }]}>{m.text}</Text>
                {!locked && (
                  <Ionicons name="create-outline" size={14} color={colors.gold} style={{ alignSelf: 'flex-end' }} />
                )}
              </Pressable>
            ) : (
              <View key={m.id} style={[s.bubble, m.from === 'bot' ? s.bot : s.user]}>
                <Text style={[s.text, m.from === 'user' && { color: '#fff' }]}>{m.text}</Text>
              </View>
            ),
          )}
          {typing && (
            <View style={[s.bubble, s.bot]}>
              <Text style={[s.text, { color: colors.muted }]}>{t('typing…')}</Text>
            </View>
          )}
        </ScrollView>

        <View style={s.composer}>
          {canChange && !editing && !done && Object.keys(answered).length > 0 && (
            <Text style={s.tip}>{t('Made a mistake? Tap any of your answers above to change it.')}</Text>
          )}
          {editing && (
            <Pressable
              onPress={() => {
                setEditing(null);
                prepare(steps[nextIndex], answers);
              }}
              accessibilityRole="button"
              style={s.cancelEdit}
            >
              <Text style={s.cancelEditText}>{t('Keep the old answer')}</Text>
            </Pressable>
          )}
          {done ? (
            <View style={{ gap: space(2) }}>
              {saveError ? <Text style={{ color: colors.primary }}>{t(saveError)}</Text> : null}
              <Text style={s.tip}>{t('Check your answers above. Tap any of them to change it.')}</Text>
              <Button title={doneTitle} onPress={() => (saved ? onDone() : save(answers))} loading={saving} />
            </View>
          ) : step?.input === 'single' ? (
            <View style={s.chips}>
              {step.options?.(answers, lang).map((o) => (
                <Chip key={o.value} label={t(o.label)} onPress={() => answer(o.value, o.label)} disabled={typing} />
              ))}
            </View>
          ) : step?.input === 'multi' ? (
            <View style={{ gap: space(3) }}>
              <View style={s.chips}>
                {step.options?.(answers, lang).map((o) => (
                  <Chip
                    key={o.value}
                    label={t(o.label)}
                    selected={picked.includes(o.value)}
                    onPress={() =>
                      setPicked((p) => (p.includes(o.value) ? p.filter((x) => x !== o.value) : [...p, o.value]))
                    }
                  />
                ))}
              </View>
              <Button
                title={`${t('Done')}${picked.length ? ` (${picked.length})` : ''}`}
                onPress={() => answer(picked)}
                disabled={!picked.length || typing}
              />
            </View>
          ) : (
            <View style={{ gap: space(2) }}>
              {!!step?.options?.(answers, lang).length && (
                <View style={s.chips}>
                  {step.options(answers, lang).map((o) => (
                    <Chip
                      key={o.value}
                      label={t(o.label)}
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
                  key={`${step?.id}-${editing ?? ''}`}
                  value={draft}
                  onChangeText={setDraft}
                  placeholder={t(step?.placeholder ?? 'Type your answer')}
                  placeholderTextColor={colors.muted}
                  style={s.input}
                  returnKeyType="send"
                  onSubmitEditing={sendDraft}
                  keyboardType={step?.keyboard === 'number-pad' ? 'number-pad' : 'default'}
                  autoFocus
                  accessibilityLabel={t('Your answer')}
                />
                {step?.optional && !draft.trim() ? (
                  <Pressable onPress={() => answer('', 'Skip')} style={s.sendBtn} accessibilityRole="button">
                    <Text style={s.sendText}>{t('Skip')}</Text>
                  </Pressable>
                ) : (
                  <Pressable
                    onPress={sendDraft}
                    style={[s.sendBtn, !draft.trim() && { opacity: 0.4 }]}
                    accessibilityRole="button"
                  >
                    <Text style={s.sendText}>{t('Send')}</Text>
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
      <Text style={[s.chipText, small && { fontSize: 14 }, selected && { color: '#fff' }]}>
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
  text: { fontSize: 16, lineHeight: 23, color: colors.text },
  composer: {
    padding: space(3),
    borderTopWidth: 1,
    borderTopColor: colors.border,
    backgroundColor: colors.surface,
  },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: space(2) },
  chip: {
    minHeight: 44,
    justifyContent: 'center',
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
    minHeight: 44,
    justifyContent: 'center',
  },
  sendText: { color: '#fff', fontWeight: '700' },
  userEditing: { borderWidth: 2, borderColor: colors.gold },
  tip: { fontSize: 13, color: colors.muted, marginBottom: space(2) },
  cancelEdit: { minHeight: 44, justifyContent: 'center', marginBottom: space(1) },
  cancelEditText: { color: colors.primary, fontWeight: '700', fontSize: 15 },
});
