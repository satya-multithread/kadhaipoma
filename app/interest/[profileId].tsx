import { FormScroll } from '@/components/FormScroll';
import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import React, { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Alert, Platform, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { ChoiceChips } from '@/components/ChoiceChips';
import { MatchAvatar } from '@/components/MatchCard';
import { Button, Card, styles } from '@/components/ui';
import { colors, radius, space } from '@/constants/theme';
import { getMatch } from '@/services/discovery';
import { hasFullDetails } from '@/services/profiles';
import { usesAstrology } from '@/services/permissions';
import { INTEREST_REASONS, NOTE_MAX, NOTE_MIN, getInterestQuota } from '@/services/matches';
import { useSession } from '@/state/session';
import { useShortlist } from '@/state/shortlist';
import type { InterestQuota, MatchProfile } from '@/types/domain';
import { useT } from '@/state/language';

/**
 * Sending an interest is never one tap. Three things first:
 *   1. why they're interested (a chip), which the other family sees, so they know why to accept or decline;
 *   2. a line in their own words, required, so real thoughts come through (a voice note is planned, PLAN.md);
 *   3. the weekly limit (20 a week), which the sender must acknowledge.
 */
export default function SendInterestScreen() {
  const { profileId } = useLocalSearchParams<{ profileId: string }>();
  const router = useRouter();
  const { activeProfile: viewer } = useSession();
  const t = useT();
  const list = useShortlist();
  const [match, setMatch] = useState<MatchProfile | null | undefined>(undefined);
  const [quota, setQuota] = useState<InterestQuota | null>(null);
  const [reasons, setReasons] = useState<string[]>([]);
  const [note, setNote] = useState('');
  const [understood, setUnderstood] = useState(false);
  const [sending, setSending] = useState(false);
  /** Set when Send is tapped with a step missing: that step turns red with a message under it. */
  const [missing, setMissing] = useState<'reason' | 'note' | 'confirm' | null>(null);
  const [micTapped, setMicTapped] = useState(false);
  const noteInput = useRef<React.ComponentRef<typeof TextInput>>(null);

  useEffect(() => {
    if (!viewer || !profileId) return;
    getMatch(viewer, profileId).then(setMatch);
    getInterestQuota(viewer.id).then(setQuota);
  }, [viewer, profileId]);

  if (match === undefined || quota === null) {
    return <ActivityIndicator color={colors.primary} style={{ marginTop: space(10) }} />;
  }
  if (match === null) return <Text style={[styles.muted, { padding: space(5) }]}>{t('This profile isn’t available.')}</Text>;

  const m = match;
  const first = m.name.split(' ')[0];
  const outOfQuota = quota.remaining <= 0;
  const noteLength = note.trim().length;
  const noteOk = noteLength >= NOTE_MIN && noteLength <= NOTE_MAX;
  // Steps still missing, in screen order. Send stays tappable and explains what's left (a grey button looks broken).
  const stillMissing = reasons.length === 0 ? 'reason' : !noteOk ? 'note' : !understood ? 'confirm' : null;
  const shownMissing = missing && missing === stillMissing ? missing : null;

  if (list.decide && !list.decide.allowed) {
    return <Text style={[styles.body, { padding: space(5) }]}>{t(list.decide.reason, list.decide.params)}</Text>;
  }
  if (viewer && !hasFullDetails(viewer)) {
    return (
      <View style={{ padding: space(5), gap: space(4) }}>
        <Text style={styles.body}>
          {t('Before sending an invite, finish the profile so {name}’s family knows the basics. It takes about three minutes.', { name: first })}
        </Text>
        <Button
          title={t('Finish the profile')}
          onPress={() => router.replace({ pathname: '/finish-profile', params: { then: `/interest/${m.id}` } })}
        />
      </View>
    );
  }

  /** Tells the person what's left, in words and in red, instead of a button that silently does nothing. */
  function explainMissing(step: 'reason' | 'note' | 'confirm') {
    setMissing(step);
    const [title, text, vars] = MISSING_TEXT[step](first, NOTE_MIN - noteLength);
    if (step === 'note') noteInput.current?.focus(); // brings the box up above the keyboard
    if (Platform.OS !== 'web') Alert.alert(t(title), t(text, vars));
  }

  async function send() {
    if (stillMissing) return explainMissing(stillMissing);
    if (reasons.length === 0) return;
    setSending(true);
    try {
      await list.sendInterest(m.id, reasons, note.trim());
      router.back();
    } catch (e) {
      Alert.alert(t('Couldn’t send'), e instanceof Error ? t(e.message) : String(e));
    } finally {
      setSending(false);
    }
  }

  return (
    <FormScroll
      contentContainerStyle={{ padding: space(4), gap: space(4) }}
      footer={
        <Button title={t('Invite {name}’s family to talk', { name: first })} onPress={send} loading={sending} disabled={outOfQuota} icon="chatbubbles" />
      }
    >
      <Stack.Screen options={{ title: t('Kadhaipoma?') }} />

      <View style={{ flexDirection: 'row', alignItems: 'center', gap: space(3) }}>
        <MatchAvatar name={m.name} hasPhoto={m.hasPhoto} size={56} />
        <View style={{ flex: 1 }}>
          <Text style={styles.h2}>
            {m.name}, {m.age}
          </Text>
          <Text style={styles.muted}>
            {m.profession} · {t(m.city)}
          </Text>
        </View>
      </View>
      <Text style={[styles.body, { color: colors.accentInk, fontWeight: '600' }]}>{t('Invite their family to talk')}</Text>

      <Card style={{ gap: space(1) }}>
        <Text style={[styles.h2, { marginBottom: space(2) }]}>{t('1. Why this match?')}</Text>
        {shownMissing === 'reason' && <Missing text={t('Pick at least one reason below.')} />}
        <ChoiceChips
          label={t('Pick one or more. {name}’s family will see them, so they know why to say yes.', { name: first })}
          options={INTEREST_REASONS.filter(
            (r) => r !== 'Our horoscopes match well' || (usesAstrology(viewer) && m.sharesHoroscope),
          ).map((r) => ({ value: r, label: t(r) }))}
          selected={reasons}
          onToggle={(r) => setReasons((cur) => (cur.includes(r) ? cur.filter((x) => x !== r) : [...cur, r]))}
        />
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
          <Text style={styles.label}>{t('In your own words (required)')}</Text>
        </View>
        <Text style={[styles.hint, { marginTop: 0, marginBottom: space(2) }]}>
          {t('A sentence or two on what drew you to {name}. Families say yes to real words, not a template.', { name: first })}
        </Text>
        <View style={[s.noteBox, shownMissing === 'note' && s.noteBoxMissing]}>
          <TextInput
            ref={noteInput}
            value={note}
            onChangeText={setNote}
            placeholder={t(m.gender === 'female' ? 'e.g. We liked that she is close to her family and loves music, like our son' : 'e.g. We liked that he is close to his family and loves music, like our daughter')}
            placeholderTextColor={colors.muted}
            accessibilityLabel={t('In your own words')}
            multiline
            maxLength={NOTE_MAX}
            style={s.noteInput}
          />
          <Pressable
            onPress={() => {
              setMicTapped(true);
              if (Platform.OS !== 'web') {
                Alert.alert(t('Voice notes are coming soon'), t('For now, please type a line in your own words.'));
              }
            }}
            accessibilityRole="button"
            accessibilityLabel={t('Record a voice note (coming soon)')}
            hitSlop={8}
            style={s.mic}
          >
            <Ionicons name="mic" size={22} color={colors.gold} />
          </Pressable>
        </View>
        {micTapped && (
          <Text style={[styles.hint, { color: colors.accentInk }]}>
            {t('Voice notes are coming soon. For now, please type a line.')}
          </Text>
        )}
        {shownMissing === 'note' && (
          <Missing text={t('Please write a line in your own words. Families say yes to real thoughts.')} />
        )}
        <Text style={[styles.hint, noteOk && { color: colors.success }]}>
          {noteLength < NOTE_MIN
            ? t('{n} more characters needed', { n: NOTE_MIN - noteLength })
            : `✓ ${note.length}/${NOTE_MAX}`}
        </Text>
      </Card>

      <Card
        style={{
          gap: space(3),
          borderColor: outOfQuota ? colors.primary : colors.accent,
        }}
      >
        <Text style={styles.h2}>{t('2. Before you send')}</Text>
        {outOfQuota ? (
          <Text style={styles.body}>
            {t('You’ve already sent {n} invites this week, the weekly limit. You can send more in a few days.', { n: quota.limit })}
          </Text>
        ) : (
          <>
            <Text style={styles.body}>
              {t('⚠️ Each profile can send only {n} invites a week, so every invite counts. You have {left} left this week. Once sent, it can’t be taken back.', { n: quota.limit, left: quota.remaining })}
            </Text>
            {shownMissing === 'confirm' && <Missing text={t('Tick this box to confirm.')} />}
            <Pressable
              onPress={() => setUnderstood(!understood)}
              accessibilityRole="checkbox"
              accessibilityState={{ checked: understood }}
              style={s.check}
            >
              <View style={[s.box, understood && s.boxOn, shownMissing === 'confirm' && s.boxMissing]}>{understood && <Text style={s.tick}>✓</Text>}</View>
              <Text style={[styles.body, { flex: 1 }]}>
                {t('I’ve read {name}’s profile and I’m sure about sending this invite.', { name: first })}
              </Text>
            </Pressable>
          </>
        )}
      </Card>
      <Button title={t('Not now')} variant="ghost" onPress={() => router.back()} />
    </FormScroll>
  );
}

/** Title and message (English keys for `t()`, with their values) for a step that's still missing. */
type MissingText = [string, string, Record<string, string | number>];
const MISSING_TEXT: Record<'reason' | 'note' | 'confirm', (first: string, short: number) => MissingText> = {
  reason: (first) => ['Pick a reason', 'Choose why you’d like to talk to {name}’s family. They see it.', { name: first }],
  note: (_first, short) =>
    short > 0
      ? ['Add a line in your own words', 'Families say yes to real thoughts. Please write a sentence or two ({n} more characters).', { n: short }]
      : ['Add a line in your own words', 'Families say yes to real thoughts. Please write a sentence or two.', {}],
  confirm: () => ['One last tick', 'Please tick the box to confirm you’re sure about sending this invite.', {}],
};

/** Red line under a step that still needs doing. */
function Missing({ text }: { text: string }) {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'flex-start', gap: space(1.5), marginVertical: space(1) }}>
      <Ionicons name="alert-circle" size={16} color={colors.danger} style={{ marginTop: 1 }} />
      <Text style={{ flex: 1, color: colors.danger, fontSize: 13, fontWeight: '600' }}>{text}</Text>
    </View>
  );
}

const s = StyleSheet.create({
  noteBox: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: space(2),
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.md,
    backgroundColor: colors.surface,
    padding: space(2),
  },
  noteBoxMissing: { borderColor: colors.danger, borderWidth: 2 },
  noteInput: { flex: 1, minHeight: 88, fontSize: 15, color: colors.text, textAlignVertical: 'top', padding: space(1) },
  mic: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  boxMissing: { borderColor: colors.danger },
  check: { flexDirection: 'row', alignItems: 'center', gap: space(3) },
  box: {
    width: 24,
    height: 24,
    borderRadius: radius.sm / 2,
    borderWidth: 2,
    borderColor: colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  boxOn: { backgroundColor: colors.primary },
  tick: { color: '#fff', fontWeight: '800', fontSize: 14 },
});
