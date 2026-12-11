import { Ionicons } from '@expo/vector-icons';
import React, { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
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
  /**
   * Saves as soon as the last question is answered, with the outro as a short thank-you while it saves, instead
   * of the answers list and a done button (founder, 2026-12-11: the mid-way review confused people).
   */
  autoFinish?: boolean;
}

/** Thrown by onComplete when one answer is missing or wrong: the flow opens that question again. */
export class MissingAnswer extends Error {
  constructor(
    readonly stepId: string,
    message = 'Please answer this question again.',
  ) {
    super(message);
  }
}

/** More single-choice options than this show as wrapping chips instead of one row each (mother tongue). */
const MAX_ROWS = 8;

/** What a summary row shows: a skipped question reads "Skipped", not the button's word. */
const shownAnswer = (shown: string | undefined): string => (!shown || shown === 'Skip' ? 'Skipped' : shown);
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
  autoFinish = false,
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
  const [draft, setDraft] = useState(() => {
    // An edit of one typed answer opens with it filled in.
    const first = steps.find((x) => x.id === cursor);
    const known = first ? (initialAnswers as Record<string, unknown>)[first.id] : undefined;
    return first?.input === 'text' && typeof known === 'string' ? known : '';
  });
  /** 'list' steps: the search text, and whether "Other" (type your own) is open. */
  const [query, setQuery] = useState('');
  const [otherOpen, setOtherOpen] = useState(false);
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
    setQuery('');
    // A typed "Other" answer from before opens with its text filled in.
    const typedOther = st?.input === 'list' && typeof raw === 'string' && !!raw && !st.options?.(a, lang).some((o) => o.value === raw);
    setOtherOpen(typedOther);
    if (typedOther) setDraft(raw as string);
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
    // A step that explains the picked option (family status) waits for Continue so it can be read.
    if (step.confirm) return;
    // A tap on a list row (it has a label) moves on like a single choice; a typed "Other" waits for Continue.
    if (step.input === 'single' || (step.input === 'list' && label !== undefined)) {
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
    if (step.input === 'list') {
      if (otherOpen && draft.trim()) return commit(draft.trim());
      if (answered[step.id]) return advance(step, answers, answered);
      return setNotice(t(otherOpen ? 'Please type an answer to carry on.' : 'Pick one to carry on.'));
    }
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
      if (e instanceof MissingAnswer && steps.some((st) => st.id === e.stepId)) {
        // Ask just that question again, instead of "start again".
        const nextAnswered = { ...answered };
        delete nextAnswered[e.stepId];
        setAnswered(nextAnswered);
        setReviewing(true);
        open(e.stepId, answers, nextAnswered);
        setNotice(t(e.message));
        return;
      }
      setSaveError(e instanceof Error ? e.message : String(e));
    } finally {
      setSaving(false);
    }
  }

  // The last question answered: save straight away (autoFinish).
  const finishing = autoFinish && !step;
  useEffect(() => {
    if (finishing && !saving && !saved && !saveError) void save();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [finishing]);

  const canGoBack = (history.length > 0 || !step) && !finishing;
  const firstScreen = history.length === 0 && Object.keys(answered).length === 0;
  const options = step?.options?.(answers, lang) ?? [];

  const footer = step ? (
    <View style={{ gap: space(3) }}>
      {reaction ? <ReactionCard key={reaction} text={reaction} /> : null}
      {/* Kept in the footer so it stays in view above a long list, and is seen before an option is picked. */}
      {step.check && !reaction ? (
        <CheckBox
          label={step.check.label(answers, lang)}
          checked={step.check.get(answers)}
          onToggle={() => setAnswers(step.check!.set(answers, !step.check!.get(answers)))}
        />
      ) : null}
      <View style={{ flexDirection: 'row', gap: space(2) }}>
        {step.optional && step.input === 'text' && !reaction ? (
          <Button title={t('Skip')} variant="secondary" onPress={() => commit('', 'Skip')} style={{ flex: 1 }} />
        ) : null}
        <Button title={t('Continue')} onPress={onContinue} style={{ flex: 2 }} />
      </View>
    </View>
  ) : finishing && !saveError ? null : (
    <View style={{ gap: space(2) }}>
      {saveError ? <Text style={s.error}>{t(saveError)}</Text> : null}
      <Button
        title={finishing ? t('Try again') : doneTitle}
        onPress={() => (saved ? onDone() : save())}
        loading={saving}
      />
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
            {step.hint?.(answers, lang) ? <Text style={s.intro}>{step.hint(answers, lang)}</Text> : null}
            {notice ? <Text style={s.error}>{notice}</Text> : null}

            {step.input === 'list' ? (
              <ListAnswer
                step={step}
                options={options}
                selected={answered[step.id]?.raw}
                query={query}
                onQuery={setQuery}
                otherOpen={otherOpen}
                onOther={() => {
                  setOtherOpen(true);
                  setReaction(null);
                }}
                draft={draft}
                onDraft={(v) => {
                  setDraft(v);
                  setReaction(null);
                }}
                onPick={(o) => {
                  setOtherOpen(false);
                  commit(o.value, o.label);
                }}
                onSubmit={onContinue}
                t={t}
              />
            ) : step.input === 'single' && options.length <= MAX_ROWS ? (
              <View style={{ gap: space(2) }}>
                {options.map((o) => (
                  <OptionRow
                    key={o.value}
                    label={t(o.label)}
                    description={o.description ? t(o.description) : undefined}
                    disabled={o.disabled}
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
            {finishing ? (
              saveError ? null : <ActivityIndicator color={colors.primary} style={{ marginTop: space(4) }} />
            ) : (
            <>
            <Text style={s.overline}>{lang === 'en' ? t('Your answers').toUpperCase() : t('Your answers')}</Text>
            <View style={s.answers}>
              {applicable
                .filter((st) => answered[st.id])
                .map((st, i) => (
                  <Pressable
                    key={st.id}
                    onPress={() => change(st.id)}
                    accessibilityRole="button"
                    accessibilityLabel={`${st.ask(answers, lang)} ${t(shownAnswer(answered[st.id].shown))}. ${t('Tap to change')}`}
                    style={({ pressed }) => [s.answerRow, i > 0 && s.answerDivider, pressed && { opacity: 0.7 }]}
                  >
                    <View style={{ flex: 1, gap: 2 }}>
                      <Text style={s.answerQ}>{st.ask(answers, lang)}</Text>
                      <Text style={s.answerA}>{t(shownAnswer(answered[st.id].shown))}</Text>
                    </View>
                    <Ionicons name="create-outline" size={18} color={colors.primary} />
                  </Pressable>
                ))}
            </View>
            </>
            )}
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

function OptionRow({
  label,
  description,
  disabled,
  selected,
  compact,
  onPress,
}: {
  label: string;
  /** Shown when the option is picked, or always when it's disabled ("Coming soon"). */
  description?: string;
  disabled?: boolean;
  selected: boolean;
  compact?: boolean;
  onPress: () => void;
}) {
  const showDescription = description && (selected || disabled);
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="radio"
      accessibilityState={{ selected, disabled }}
      style={({ pressed }) => [
        s.option,
        compact && s.optionCompact,
        selected && s.optionSelected,
        disabled && { opacity: 0.55 },
        pressed && { transform: [{ scale: 0.985 }] },
      ]}
    >
      <View style={{ flex: 1, gap: 4 }}>
        <Text style={[s.optionText, selected && { color: colors.primary }]}>{label}</Text>
        {showDescription ? <Text style={s.optionDescription}>{description}</Text> : null}
      </View>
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

/** A tick box under the question, e.g. "Not particular about my partner's community (Caste no bar)". */
function CheckBox({ label, checked, onToggle }: { label: string; checked: boolean; onToggle: () => void }) {
  return (
    <Pressable
      onPress={onToggle}
      accessibilityRole="checkbox"
      accessibilityState={{ checked }}
      style={({ pressed }) => [s.check, pressed && { opacity: 0.7 }]}
    >
      <Ionicons name={checked ? 'checkbox' : 'square-outline'} size={24} color={checked ? colors.primary : colors.muted} />
      <Text style={s.checkText}>{label}</Text>
    </Pressable>
  );
}

/**
 * A long list to pick one from (community, education, country, height): optional search, group headings, and an
 * "Other" row at the end that opens a box to type an answer that isn't in the list.
 */
function ListAnswer({
  step,
  options,
  selected,
  query,
  onQuery,
  otherOpen,
  onOther,
  draft,
  onDraft,
  onPick,
  onSubmit,
  t,
}: {
  step: BotStep;
  options: BotOption[];
  selected: string | string[] | undefined;
  query: string;
  onQuery: (v: string) => void;
  otherOpen: boolean;
  onOther: () => void;
  draft: string;
  onDraft: (v: string) => void;
  onPick: (o: BotOption) => void;
  onSubmit: () => void;
  t: (s: string) => string;
}) {
  const q = query.trim().toLowerCase();
  const shown = q ? options.filter((o) => o.label.toLowerCase().includes(q) || t(o.label).toLowerCase().includes(q)) : options;
  const rows: React.ReactNode[] = [];
  let group: string | undefined;
  for (const o of shown) {
    if (o.group && o.group !== group) {
      group = o.group;
      rows.push(
        <Text key={`g:${o.group}`} style={s.groupHeading}>
          {t(o.group)}
        </Text>,
      );
    }
    rows.push(
      <OptionRow
        key={o.value}
        compact
        label={t(o.label)}
        description={o.description ? t(o.description) : undefined}
        disabled={o.disabled}
        selected={!otherOpen && selected === o.value}
        onPress={() => onPick(o)}
      />,
    );
  }
  return (
    <View style={{ gap: space(2) }}>
      {step.searchable ? (
        <View style={s.search}>
          <Ionicons name="search" size={18} color={colors.muted} />
          <TextInput
            value={query}
            onChangeText={onQuery}
            placeholder={t('Search')}
            placeholderTextColor={colors.faint}
            style={s.searchInput}
            autoCorrect={false}
            accessibilityLabel={t('Search')}
          />
        </View>
      ) : null}
      {rows}
      {q && shown.length === 0 ? <Text style={s.intro}>{t('Not in the list? Use Other below.')}</Text> : null}
      {step.other ? (
        otherOpen ? (
          <View style={{ gap: space(2) }}>
            <Text style={s.groupHeading}>{t(step.other.label)}</Text>
            <TextInput
              value={draft}
              onChangeText={onDraft}
              placeholder={t(step.other.placeholder)}
              placeholderTextColor={colors.faint}
              style={s.input}
              returnKeyType="next"
              onSubmitEditing={onSubmit}
              autoFocus
              accessibilityLabel={t(step.other.label)}
            />
          </View>
        ) : (
          <OptionRow compact label={`${t(step.other.label)}…`} selected={false} onPress={onOther} />
        )
      ) : null}
    </View>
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
        style={[s.input, step.multiline && s.paragraph]}
        returnKeyType={step.multiline ? 'default' : 'next'}
        onSubmitEditing={step.multiline ? undefined : onSubmit}
        keyboardType={step.keyboard === 'number-pad' ? 'number-pad' : 'default'}
        multiline={step.multiline}
        maxLength={step.maxLength}
        textAlignVertical={step.multiline ? 'top' : undefined}
        autoFocus
        accessibilityLabel={label}
      />
      {step.multiline && step.maxLength ? (
        <Text style={s.counter}>
          {value.length}/{step.maxLength}
        </Text>
      ) : null}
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
  backText: { color: colors.primary, fontFamily: fonts.semibold, fontSize: 14 },
  progress: { flexDirection: 'row', gap: space(1.5) },
  track: { flex: 1, height: 4, borderRadius: 2, backgroundColor: colors.primarySoft, overflow: 'hidden' },
  fill: { height: 4, backgroundColor: colors.primary },
  body: { padding: space(4), paddingTop: space(4), gap: space(4) },
  intro: { fontSize: 14, lineHeight: 20, color: colors.muted },
  milestone: { flexDirection: 'row', alignItems: 'center', gap: space(2) },
  milestoneText: { flex: 1, fontSize: 14, color: colors.success, fontFamily: fonts.medium },
  overline: { fontFamily: fonts.medium, fontSize: 13, letterSpacing: 1, color: colors.primary },
  question: { fontFamily: fonts.display, fontSize: 20, lineHeight: 28, color: colors.text },
  error: { color: colors.danger, fontSize: 14, lineHeight: 20 },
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
  optionCompact: { minHeight: 48, paddingVertical: space(2.5) },
  optionDescription: { fontSize: 14, lineHeight: 19, color: colors.muted },
  groupHeading: { fontFamily: fonts.semibold, fontSize: 14, color: colors.muted, marginTop: space(2) },
  search: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space(2),
    minHeight: 48,
    paddingHorizontal: space(3),
    borderRadius: radius.sm,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
  },
  searchInput: { flex: 1, fontSize: 15, color: colors.text, paddingVertical: space(2) },
  check: { flexDirection: 'row', alignItems: 'center', gap: space(3), minHeight: 48 },
  checkText: { flex: 1, fontSize: 14, lineHeight: 19, color: colors.text },
  paragraph: { minHeight: 160 },
  counter: { alignSelf: 'flex-end', fontSize: 13, color: colors.muted },
  optionSelected: { borderColor: colors.primary, borderWidth: 1.5, backgroundColor: colors.primaryTint },
  optionText: { flex: 1, fontSize: 15, lineHeight: 20, color: colors.text, fontWeight: '600' },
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
  chipText: { color: colors.text, fontWeight: '600', fontSize: 14 },
  input: {
    minHeight: 52,
    backgroundColor: colors.surface,
    borderRadius: radius.sm,
    borderWidth: 1,
    borderColor: colors.border,
    paddingHorizontal: space(4),
    paddingVertical: space(3),
    fontSize: 15,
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
  reactionText: { flex: 1, fontSize: 15, lineHeight: 21, color: colors.text },
  answers: {
    backgroundColor: colors.surface,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    paddingHorizontal: space(4),
  },
  answerRow: { flexDirection: 'row', alignItems: 'center', gap: space(3), minHeight: 56, paddingVertical: space(3) },
  answerDivider: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.border },
  answerQ: { fontSize: 13, lineHeight: 17, color: colors.muted },
  answerA: { fontSize: 15, lineHeight: 20, color: colors.text },
});
