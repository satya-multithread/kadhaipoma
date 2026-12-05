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
import { INTEREST_REASONS, NOTE_MAX, NOTE_MIN, getInterestQuota } from '@/services/matches';
import { useSession } from '@/state/session';
import { useShortlist } from '@/state/shortlist';
import type { InterestQuota, MatchProfile } from '@/types/domain';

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
  const list = useShortlist();
  const [match, setMatch] = useState<MatchProfile | null | undefined>(undefined);
  const [quota, setQuota] = useState<InterestQuota | null>(null);
  const [reason, setReason] = useState<string | null>(null);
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
  if (match === null) return <Text style={[styles.muted, { padding: space(5) }]}>This profile isn’t available.</Text>;

  const m = match;
  const first = m.name.split(' ')[0];
  const outOfQuota = quota.remaining <= 0;
  const noteLength = note.trim().length;
  const noteOk = noteLength >= NOTE_MIN && noteLength <= NOTE_MAX;
  // Steps still missing, in screen order. Send stays tappable and explains what's left (a grey button looks broken).
  const stillMissing = !reason ? 'reason' : !noteOk ? 'note' : !understood ? 'confirm' : null;
  const shownMissing = missing && missing === stillMissing ? missing : null;

  if (list.decide && !list.decide.allowed) {
    return <Text style={[styles.body, { padding: space(5) }]}>{list.decide.reason}</Text>;
  }

  /** Tells the person what's left, in words and in red, instead of a button that silently does nothing. */
  function explainMissing(step: 'reason' | 'note' | 'confirm') {
    setMissing(step);
    const [title, text] = MISSING_TEXT[step](first, NOTE_MIN - noteLength);
    if (step === 'note') noteInput.current?.focus(); // brings the box up above the keyboard
    if (Platform.OS !== 'web') Alert.alert(title, text);
  }

  async function send() {
    if (stillMissing) return explainMissing(stillMissing);
    if (!reason) return;
    setSending(true);
    try {
      await list.sendInterest(m.id, reason, note.trim());
      router.back();
    } catch (e) {
      Alert.alert('Couldn’t send', e instanceof Error ? e.message : String(e));
    } finally {
      setSending(false);
    }
  }

  return (
    <FormScroll
      contentContainerStyle={{ padding: space(4), gap: space(4) }}
      footer={
        <Button title={`Send interest to ${first}`} onPress={send} loading={sending} disabled={outOfQuota} icon="heart" />
      }
    >
      <Stack.Screen options={{ title: 'Send interest' }} />

      <View style={{ flexDirection: 'row', alignItems: 'center', gap: space(3) }}>
        <MatchAvatar name={m.name} hasPhoto={m.hasPhoto} size={56} />
        <View style={{ flex: 1 }}>
          <Text style={styles.h2}>
            {m.name}, {m.age}
          </Text>
          <Text style={styles.muted}>
            {m.profession} · {m.city}
          </Text>
        </View>
      </View>

      <Card style={{ gap: space(1) }}>
        <Text style={[styles.h2, { marginBottom: space(2) }]}>1. Why are you interested?</Text>
        {shownMissing === 'reason' && <Missing text="Pick one reason below." />}
        <ChoiceChips
          label={`${first}’s family will see this, so they know why to say yes.`}
          options={INTEREST_REASONS.map((r) => ({ value: r, label: r }))}
          selected={reason ? [reason] : []}
          onToggle={setReason}
        />
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
          <Text style={styles.label}>In your own words (required)</Text>
        </View>
        <Text style={[styles.hint, { marginTop: 0, marginBottom: space(2) }]}>
          A sentence or two on what drew you to {first}. Families say yes to real words, not a template.
        </Text>
        <View style={[s.noteBox, shownMissing === 'note' && s.noteBoxMissing]}>
          <TextInput
            ref={noteInput}
            value={note}
            onChangeText={setNote}
            placeholder={`e.g. We liked that ${m.gender === 'female' ? 'she is close to her' : 'he is close to his'} family and loves music, like our son`}
            placeholderTextColor={colors.muted}
            accessibilityLabel="In your own words"
            multiline
            maxLength={NOTE_MAX}
            style={s.noteInput}
          />
          <Pressable
            onPress={() => {
              setMicTapped(true);
              if (Platform.OS !== 'web') {
                Alert.alert('Voice notes are coming soon', 'For now, please type a line in your own words.');
              }
            }}
            accessibilityRole="button"
            accessibilityLabel="Record a voice note (coming soon)"
            hitSlop={8}
            style={s.mic}
          >
            <Ionicons name="mic" size={22} color={colors.gold} />
          </Pressable>
        </View>
        {micTapped && (
          <Text style={[styles.hint, { color: colors.accentInk }]}>
            Voice notes are coming soon. For now, please type a line.
          </Text>
        )}
        {shownMissing === 'note' && (
          <Missing text="Please write a line in your own words. Families say yes to real thoughts." />
        )}
        <Text style={[styles.hint, noteOk && { color: colors.success }]}>
          {noteLength < NOTE_MIN
            ? `${NOTE_MIN - noteLength} more character${NOTE_MIN - noteLength === 1 ? '' : 's'} needed`
            : `✓ ${note.length}/${NOTE_MAX}`}
        </Text>
      </Card>

      <Card
        style={{
          gap: space(3),
          borderColor: outOfQuota ? colors.primary : colors.accent,
        }}
      >
        <Text style={styles.h2}>2. Before you send</Text>
        {outOfQuota ? (
          <Text style={styles.body}>
            You’ve already sent {quota.limit} interests this week, the weekly limit. You can send more in a few days.
          </Text>
        ) : (
          <>
            <Text style={styles.body}>
              ⚠️ Each profile can send only {quota.limit} interests a week, so every interest counts. You have{' '}
              <Text style={{ fontWeight: '800' }}>{quota.remaining}</Text> left this week. Once sent, it can’t be taken
              back.
            </Text>
            {shownMissing === 'confirm' && <Missing text="Tick this box to confirm." />}
            <Pressable
              onPress={() => setUnderstood(!understood)}
              accessibilityRole="checkbox"
              accessibilityState={{ checked: understood }}
              style={s.check}
            >
              <View style={[s.box, understood && s.boxOn, shownMissing === 'confirm' && s.boxMissing]}>{understood && <Text style={s.tick}>✓</Text>}</View>
              <Text style={[styles.body, { flex: 1 }]}>
                I’ve read {first}’s profile and I’m sure about sending this interest.
              </Text>
            </Pressable>
          </>
        )}
      </Card>
      <Button title="Not now" variant="ghost" onPress={() => router.back()} />
    </FormScroll>
  );
}

const MISSING_TEXT: Record<'reason' | 'note' | 'confirm', (first: string, short: number) => [string, string]> = {
  reason: (first) => ['Pick a reason', `Choose why you’re interested in ${first}. Their family sees it.`],
  note: (_first, short) => [
    'Add a line in your own words',
    `Families say yes to real thoughts. Please write a sentence or two${short > 0 ? ` (${short} more characters)` : ''}.`,
  ],
  confirm: () => ['One last tick', 'Please tick the box to confirm you’re sure about sending this interest.'],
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
  noteInput: { flex: 1, minHeight: 88, fontSize: 16, color: colors.text, textAlignVertical: 'top', padding: space(1) },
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
