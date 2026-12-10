import { Ionicons } from '@expo/vector-icons';
import React, { useEffect, useRef, useState } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import Animated, { FadeInDown } from 'react-native-reanimated';
import { SafeAreaView } from 'react-native-safe-area-context';
import { FormScroll } from '@/components/FormScroll';
import { Button } from '@/components/ui';
import { colors, fonts, radius, space } from '@/constants/theme';
import { type ChatAnswer, clearChatDraft, loadChatDraft, saveChatDraft } from '@/services/chatDrafts';
import { type BotOption, type BotStep, type OnboardingAnswers, SEGMENTS, type SegmentId } from '@/services/onboardingScript';
import { useLanguage } from '@/state/language';

interface StepFlowProps {
  steps: BotStep[];
  /** Shown above the first question (not when they come back to a saved draft). */
  intro: string[];
  /** The last screen's title and lines, above the list of answers. */
  outro: string[];
  /** What's already known, e.g. the name, so the wording fits ("Where does Meena work?"). */
  initialAnswers?: OnboardingAnswers;
  /** Saves progress under this key after every answer, so leaving halfway resumes (services/chatDrafts.ts). */
  draftKey?: string;
  /** Saves the answers when they tap the done button. Throw to show the error. */
  onComplete: (answers: OnboardingAnswers) => Promise<void>;
  /** The button on the last screen. */
  doneTitle: string;
  onDone: () => void;
  /**
   * An answer whose step says `stop` (a religion we don't serve yet, services/community.ts): the flow goes no
   * further and the screen shows what comes instead. The answer isn't kept, so Back from there asks it again.
   */
  onStop?: (answers: OnboardingAnswers) => void;
}

/** More single-choice options than this show as wrapping chips instead of one row each (mother tongue). */
const MAX_ROWS = 8;

const applies = (st: BotStep, a: OnboardingAnswers) => !st.when || st.when(a);

/**
 * Onboarding, one question per screen (founder, 2026-12-08: the chat felt long and confusing). A progress bar on
 * top has one dash per section (SEGMENTS in services/onboardingScript.ts), the section's name sits above the
 * question, and a few answers get a short, warm line back (`ack`) before they carry on.
 *
 * Same steps, answers and drafts as the old chat (components/BotChat.tsx), so the screens using it only swap the
 * component. A single-choice tap moves on by itself unless there's a line to show; Back walks to earlier
 * questions with their answers filled in, and the last screen lists every answer, tap one to change it.
 */
export function StepFlow({
  steps,
  intro,
  outro,
  initialAnswers = {},
  draftKey,
  onComplete,
  doneTitle,
  onDone,
  onStop,
}: StepFlowProps) {
  const { lang, t } = useLanguage();
  const [resumed] = useState(() => (draftKey ? loadChatDraft(draftKey) : null));
  const [answers, setAnswers] = useState<OnboardingAnswers>(() => ({ ...initialAnswers, ...resumed?.answers }));
  const [answered, setAnswered] = useState<Record<string, ChatAnswer>>(() => resumed?.answered ?? {});
  /** The question on screen; null = the last screen (all answered). */
  const [cursor, setCursor] = useState<string | null>(() => {
    const a = { ...initialAnswers, ...resumed?.answers };
    const done = resumed?.answered ?? {};
    return steps.find((st) => applies(st, a) && !done[st.id])?.id ?? null;
  });
  /** Questions passed through, for Back. */
  const [history, setHistory] = useState<string[]>([]);
  /** Opened from the answers list: once it's answered, go back to the list. */
  const [reviewing, setReviewing] = useState(false);
  const [draft, setDraft] = useState('');
  const [picked, setPicked] = useState<string[]>(() => {
    const st = steps.find((x) => x.id === cursor);
    return st?.input === 'multi' ? (st.preselect?.(answers) ?? []) : [];
  });
  /** An answer that didn't fit, asked again kindly. */
  const [notice, setNotice] = useState<string | null>(null);
  /** The warm line for the answer just given. */
  const [reaction, setReaction] = useState<string | null>(null);
  /** "Family roots done. 2 of 4 sections.", shown on the first question of the next section. */
  const [milestone, setMilestone] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);
  /** A single-choice tap moves on after a short pause; taps in that pause are ignored. */
  const moving = useRef(false);

  const step = cursor ? steps.find((st) => st.id === cursor) : undefined;
  const applicable = steps.filter((st) => applies(st, answers));
  const segmentIds = sectionsOf(applicable);
  const segmentName = (id: SegmentId) => SEGMENTS[id][lang];

  // Save progress after every answer.
  useEffect(() => {
    if (draftKey && !saved) saveChatDraft(draftKey, { answers, answered });
  }, [draftKey, answers, answered, saved]);

  /** Shows question `id` (null = the last screen) with its earlier answer filled in. */
  function open(id: string | null, a: OnboardingAnswers, ans: Record<string, ChatAnswer>) {
    const st = id ? steps.find((x) => x.id === id) : undefined;
    const raw = st ? ans[st.id]?.raw : undefined;
    setCursor(id);
    setNotice(null);
    setReaction(null);
    setDraft(st?.input === 'text' && typeof raw === 'string' ? raw : '');
    setPicked(st?.input === 'multi' ? (Array.isArray(raw) ? raw : (st.preselect?.(a) ?? [])) : []);
    if (!id) setReviewing(false);
  }

  /** On to the next question in order (or the first one still open, or the last screen). */
  function advance(from: BotStep, a: OnboardingAnswers, ans: Record<string, ChatAnswer>) {
    const list = steps.filter((st) => applies(st, a));
    const firstOpen = list.find((st) => !ans[st.id]);
    // The next applicable step after this one in the script's order. (Counting in `list` broke when answering a step
    // made it stop applying, like gender with `when: !a.gender`: it went back to the first question.)
    const at = steps.findIndex((st) => st.id === from.id);
    const following = steps.slice(at + 1).find((st) => applies(st, a));
    const next = reviewing ? firstOpen : (following ?? firstOpen);
    const sections = sectionsOf(list);
    const finished = from.segment && list.filter((st) => st.segment === from.segment).every((st) => ans[st.id]);
    setMilestone(
      next && from.segment && next.segment !== from.segment && finished && sections.length > 1
        ? t('{segment} done. {k} of {n} sections.', {
            segment: SEGMENTS[from.segment][lang],
            k: sections.indexOf(from.segment) + 1,
            n: sections.length,
          })
        : null,
    );
    setHistory((h) => [...h, from.id]);
    open(next?.id ?? null, a, ans);
  }

  /** Records the answer. Moves on, unless it didn't fit or there's a warm line to show first. */
  function commit(value: string | string[], label?: string) {
    if (!step || moving.current || saving || saved) return;
    const result = step.apply(answers, value, lang);
    if ('error' in result) {
      if (result.answers) setAnswers(result.answers);
      setReaction(null);
      setNotice(t(result.error));
      return;
    }
    if (step.stop?.(result.answers)) {
      setNotice(null);
      onStop?.(result.answers);
      return;
    }
    const shown = result.shown ?? label ?? (Array.isArray(value) ? value.join(', ') : value);
    const nextAnswered = { ...answered, [step.id]: { raw: value, shown } };
    // A changed answer re-asks the questions that depend on it (e.g. elder/younger after the brother count).
    const before = answered[step.id]?.raw;
    if (before !== undefined && JSON.stringify(before) !== JSON.stringify(value)) {
      for (const id of step.resets ?? []) delete nextAnswered[id];
    }
    setAnswers(result.answers);
    setAnswered(nextAnswered);
    setNotice(null);
    const ack = step.ack?.(result.answers, lang);
    if (ack) {
      setReaction(ack);
      return;
    }
    if (step.input === 'single') {
      // Let the tapped option show as picked for a moment.
      moving.current = true;
      setTimeout(() => {
        moving.current = false;
        advance(step, result.answers, nextAnswered);
      }, 250);
    } else {
      advance(step, result.answers, nextAnswered);
    }
  }

  function onContinue() {
    if (!step) return;
    if (reaction) return advance(step, answers, answered);
    if (step.input === 'single') {
      if (answered[step.id]) return advance(step, answers, answered);
      return setNotice(t('Pick one to carry on.'));
    }
    if (step.input === 'multi') return commit(picked);
    const typed = draft.trim();
    if (typed) return commit(typed);
    if (step.optional) return commit('', 'Skip');
    setNotice(t('Please type an answer to carry on.'));
  }

  function goBack() {
    const list = steps.filter((st) => applies(st, answers));
    const h = [...history];
    let prev = h.pop();
    while (prev && !list.some((st) => st.id === prev)) prev = h.pop();
    // From the answers list with no history (a resumed draft), go to the last question.
    if (!prev && !step) prev = list.at(-1)?.id;
    if (!prev) return;
    setHistory(h);
    setMilestone(null);
    setReviewing(false);
    open(prev, answers, answered);
  }

  function change(id: string) {
    if (saving || saved) return;
    setMilestone(null);
    setReviewing(true);
    open(id, answers, answered);
  }

  async function save() {
    setSaving(true);
    setSaveError(null);
    try {
      await onComplete(answers);
      if (draftKey) clearChatDraft(draftKey);
      setSaved(true);
      onDone();
    } catch (e) {
      setSaveError(e instanceof Error ? e.message : String(e));
    } finally {
      setSaving(false);
    }
  }

  const canGoBack = history.length > 0 || !step;
  const firstScreen = history.length === 0 && Object.keys(answered).length === 0;
  const options = step?.options?.(answers, lang) ?? [];

  const footer = step ? (
    <View style={{ gap: space(3) }}>
      {reaction ? <ReactionCard key={reaction} text={reaction} /> : null}
      <View style={{ flexDirection: 'row', gap: space(2) }}>
        {step.optional && step.input === 'text' && !reaction ? (
          <Button title={t('Skip')} variant="secondary" onPress={() => commit('', 'Skip')} style={{ flex: 1 }} />
        ) : null}
        <Button title={t('Continue')} onPress={onContinue} style={{ flex: 2 }} />
      </View>
    </View>
  ) : (
    <View style={{ gap: space(2) }}>
      {saveError ? <Text style={s.error}>{t(saveError)}</Text> : null}
      <Button title={doneTitle} onPress={() => (saved ? onDone() : save())} loading={saving} />
    </View>
  );

  return (
    <SafeAreaView edges={['bottom']} style={{ flex: 1, backgroundColor: colors.bg }}>
      <View style={s.top}>
        <Pressable
          onPress={goBack}
          disabled={!canGoBack || saving || saved}
          accessibilityRole="button"
          accessibilityLabel={t('Back')}
          hitSlop={8}
          style={({ pressed }) => [s.back, { opacity: canGoBack ? (pressed ? 0.6 : 1) : 0 }]}
        >
          <Ionicons name="chevron-back" size={18} color={colors.primary} />
          <Text style={s.backText}>{t('Back')}</Text>
        </Pressable>
        <ProgressBar
          sections={segmentIds.map((id) => {
            const inSection = applicable.filter((st) => st.segment === id);
            return { id, done: inSection.filter((st) => answered[st.id]).length, total: inSection.length };
          })}
        />
      </View>

      <FormScroll contentContainerStyle={s.body} footer={footer}>
        {step ? (
          <View key={step.id} style={{ gap: space(4) }}>
            {firstScreen && intro.length > 0 ? (
              <Text style={s.intro}>{intro.join(' ')}</Text>
            ) : resumed && history.length === 0 && !reviewing ? (
              <Text style={s.intro}>{t('Welcome back. Carrying on where you left off.')}</Text>
            ) : null}
            {milestone ? (
              <View style={s.milestone}>
                <Ionicons name="checkmark-circle" size={18} color={colors.success} />
                <Text style={s.milestoneText}>{milestone}</Text>
              </View>
            ) : null}
            {step.segment ? <Text style={s.overline}>{lang === 'en' ? segmentName(step.segment).toUpperCase() : segmentName(step.segment)}</Text> : null}
            <Text style={s.question} accessibilityRole="header">
              {step.ask(answers, lang)}
            </Text>
            {notice ? <Text style={s.error}>{notice}</Text> : null}

            {step.input === 'single' && options.length <= MAX_ROWS ? (
              <View style={{ gap: space(2) }}>
                {options.map((o) => (
                  <OptionRow
                    key={o.value}
                    label={t(o.label)}
                    selected={answered[step.id]?.raw === o.value}
                    onPress={() => commit(o.value, o.label)}
                  />
                ))}
              </View>
            ) : step.input === 'single' || step.input === 'multi' ? (
              <View style={s.chips}>
                {options.map((o) => {
                  const selected = step.input === 'multi' ? picked.includes(o.value) : answered[step.id]?.raw === o.value;
                  return (
                    <Chip
                      key={o.value}
                      label={t(o.label)}
                      selected={selected}
                      onPress={() => {
                        if (step.input === 'single') return commit(o.value, o.label);
                        setReaction(null);
                        setPicked((p) => (p.includes(o.value) ? p.filter((x) => x !== o.value) : [...p, o.value]));
                      }}
                    />
                  );
                })}
              </View>
            ) : (
              <TextAnswer
                step={step}
                value={draft}
                suggestions={options}
                placeholder={t(step.placeholder ?? 'Type your answer')}
                label={t('Your answer')}
                onChange={(v) => {
                  setDraft(v);
                  setReaction(null);
                }}
                onSubmit={onContinue}
                onSuggestion={(o) => {
                  setDraft(o.value);
                  commit(o.value, o.label);
                }}
                t={t}
              />
            )}
          </View>
        ) : (
          <View style={{ gap: space(4) }}>
            <Text style={s.question} accessibilityRole="header">
              {outro[0]}
            </Text>
            {outro.slice(1).map((line, i) => (
              <Text key={i} style={s.intro}>
                {line}
              </Text>
            ))}
            <Text style={s.overline}>{lang === 'en' ? t('Your answers').toUpperCase() : t('Your answers')}</Text>
            <View style={s.answers}>
              {applicable
                .filter((st) => answered[st.id])
                .map((st, i) => (
                  <Pressable
                    key={st.id}
                    onPress={() => change(st.id)}
                    accessibilityRole="button"
                    accessibilityLabel={`${st.ask(answers, lang)} ${t(answered[st.id].shown || 'Skip')}. ${t('Tap to change')}`}
                    style={({ pressed }) => [s.answerRow, i > 0 && s.answerDivider, pressed && { opacity: 0.7 }]}
                  >
                    <View style={{ flex: 1, gap: 2 }}>
                      <Text style={s.answerQ}>{st.ask(answers, lang)}</Text>
                      <Text style={s.answerA}>{t(answered[st.id].shown || 'Skip')}</Text>
                    </View>
                    <Ionicons name="create-outline" size={18} color={colors.primary} />
                  </Pressable>
                ))}
            </View>
          </View>
        )}
      </FormScroll>
    </SafeAreaView>
  );
}

/** The sections of these questions, in the order they're asked. */
function sectionsOf(list: BotStep[]): SegmentId[] {
  const out: SegmentId[] = [];
  for (const st of list) if (st.segment && !out.includes(st.segment)) out.push(st.segment);
  return out;
}

function ProgressBar({ sections }: { sections: { id: SegmentId; done: number; total: number }[] }) {
  return (
    <View style={s.progress} accessibilityRole="progressbar">
      {sections.map((x) => (
        <View key={x.id} style={s.track}>
          <View style={[s.fill, { width: `${(x.done / Math.max(x.total, 1)) * 100}%` }]} />
        </View>
      ))}
    </View>
  );
}

/** The warm line for an answer: fades and rises in. */
function ReactionCard({ text }: { text: string }) {
  return (
    <Animated.View entering={FadeInDown.duration(260)} accessibilityLiveRegion="polite" style={s.reaction}>
      <Ionicons name="sparkles-outline" size={20} color={colors.accent} />
      <Text style={s.reactionText}>{text}</Text>
    </Animated.View>
  );
}

function OptionRow({ label, selected, onPress }: { label: string; selected: boolean; onPress: () => void }) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="radio"
      accessibilityState={{ selected }}
      style={({ pressed }) => [s.option, selected && s.optionSelected, pressed && { transform: [{ scale: 0.985 }] }]}
    >
      <Text style={[s.optionText, selected && { color: colors.primary }]}>{label}</Text>
      <Ionicons
        name={selected ? 'checkmark-circle' : 'ellipse-outline'}
        size={22}
        color={selected ? colors.primary : colors.border}
      />
    </Pressable>
  );
}

function Chip({ label, selected, onPress }: { label: string; selected: boolean; onPress: () => void }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ selected }}
      onPress={onPress}
      style={({ pressed }) => [s.chip, selected && s.chipSelected, pressed && { opacity: 0.85 }]}
    >
      <Text style={[s.chipText, selected && { color: '#fff' }]}>
        {selected ? '✓ ' : ''}
        {label}
      </Text>
    </Pressable>
  );
}

function TextAnswer({
  step,
  value,
  suggestions,
  placeholder,
  label,
  onChange,
  onSubmit,
  onSuggestion,
  t,
}: {
  step: BotStep;
  value: string;
  suggestions: BotOption[];
  placeholder: string;
  label: string;
  onChange: (v: string) => void;
  onSubmit: () => void;
  onSuggestion: (o: BotOption) => void;
  t: (s: string) => string;
}) {
  return (
    <View style={{ gap: space(3) }}>
      <TextInput
        value={value}
        onChangeText={onChange}
        placeholder={placeholder}
        placeholderTextColor={colors.faint}
        style={s.input}
        returnKeyType="next"
        onSubmitEditing={onSubmit}
        keyboardType={step.keyboard === 'number-pad' ? 'number-pad' : 'default'}
        autoFocus
        accessibilityLabel={label}
      />
      {suggestions.length > 0 ? (
        <View style={s.chips}>
          {suggestions.map((o) => (
            <Chip key={o.value} label={t(o.label)} selected={value === o.value} onPress={() => onSuggestion(o)} />
          ))}
        </View>
      ) : null}
    </View>
  );
}

const s = StyleSheet.create({
  top: {
    paddingHorizontal: space(4),
    paddingTop: space(2),
    paddingBottom: space(3),
    gap: space(2),
    backgroundColor: colors.bg,
  },
  back: { flexDirection: 'row', alignItems: 'center', alignSelf: 'flex-start', minHeight: 44, gap: 2 },
  backText: { color: colors.primary, fontFamily: fonts.semibold, fontSize: 15 },
  progress: { flexDirection: 'row', gap: space(1.5) },
  track: { flex: 1, height: 4, borderRadius: 2, backgroundColor: colors.primarySoft, overflow: 'hidden' },
  fill: { height: 4, backgroundColor: colors.primary },
  body: { padding: space(4), paddingTop: space(4), gap: space(4) },
  intro: { fontSize: 15, lineHeight: 22, color: colors.muted },
  milestone: { flexDirection: 'row', alignItems: 'center', gap: space(2) },
  milestoneText: { flex: 1, fontSize: 15, color: colors.success, fontFamily: fonts.medium },
  overline: { fontFamily: fonts.medium, fontSize: 13, letterSpacing: 1, color: colors.primary },
  question: { fontFamily: fonts.display, fontSize: 24, lineHeight: 32, color: colors.text },
  error: { color: colors.danger, fontSize: 15, lineHeight: 22 },
  option: {
    minHeight: 56,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: space(3),
    paddingHorizontal: space(4),
    paddingVertical: space(3),
    borderRadius: radius.sm,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
  },
  optionSelected: { borderColor: colors.primary, borderWidth: 1.5, backgroundColor: colors.primaryTint },
  optionText: { flex: 1, fontSize: 16, lineHeight: 22, color: colors.text, fontWeight: '600' },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: space(2) },
  chip: {
    minHeight: 44,
    justifyContent: 'center',
    paddingVertical: space(2.5),
    paddingHorizontal: space(4),
    borderRadius: radius.pill,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
  },
  chipSelected: { backgroundColor: colors.primary, borderColor: colors.primary },
  chipText: { color: colors.text, fontWeight: '600', fontSize: 15 },
  input: {
    minHeight: 52,
    backgroundColor: colors.surface,
    borderRadius: radius.sm,
    borderWidth: 1,
    borderColor: colors.border,
    paddingHorizontal: space(4),
    paddingVertical: space(3),
    fontSize: 17,
    color: colors.text,
  },
  reaction: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: space(3),
    padding: space(4),
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.primarySoft,
    backgroundColor: colors.primaryTint,
  },
  reactionText: { flex: 1, fontSize: 16, lineHeight: 23, color: colors.text },
  answers: {
    backgroundColor: colors.surface,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    paddingHorizontal: space(4),
  },
  answerRow: { flexDirection: 'row', alignItems: 'center', gap: space(3), minHeight: 56, paddingVertical: space(3) },
  answerDivider: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.border },
  answerQ: { fontSize: 13, lineHeight: 18, color: colors.muted },
  answerA: { fontSize: 16, lineHeight: 22, color: colors.text },
});
