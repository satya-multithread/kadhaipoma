import { FormScroll } from '@/components/FormScroll';
import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import React, { useEffect, useState } from 'react';
import { ActivityIndicator, Alert, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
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
  const ready = !!reason && noteOk && understood && !outOfQuota;

  if (list.decide && !list.decide.allowed) {
    return <Text style={[styles.body, { padding: space(5) }]}>{list.decide.reason}</Text>;
  }

  async function send() {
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
      footer={<Button title={`Send interest to ${first}`} onPress={send} loading={sending} disabled={!ready} />}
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
        <ChoiceChips
          label={`${first}’s family will see this, so they know why to say yes.`}
          options={INTEREST_REASONS.map((r) => ({ value: r, label: r }))}
          selected={reason ? [reason] : []}
          onToggle={setReason}
        />
        <Text style={styles.label}>In your own words</Text>
        <Text style={[styles.hint, { marginTop: 0, marginBottom: space(2) }]}>
          A sentence or two on what drew you to {first}. Families say yes to real words, not a template.
        </Text>
        <TextInput
          value={note}
          onChangeText={setNote}
          placeholder={`e.g. We liked that ${m.gender === 'female' ? 'she is close to her' : 'he is close to his'} family and loves music, like our son`}
          placeholderTextColor={colors.muted}
          accessibilityLabel="In your own words"
          multiline
          maxLength={NOTE_MAX}
          style={[styles.input, { minHeight: 88, textAlignVertical: 'top' }]}
        />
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
            <Pressable
              onPress={() => setUnderstood(!understood)}
              accessibilityRole="checkbox"
              accessibilityState={{ checked: understood }}
              style={s.check}
            >
              <View style={[s.box, understood && s.boxOn]}>{understood && <Text style={s.tick}>✓</Text>}</View>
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

const s = StyleSheet.create({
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
