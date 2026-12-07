import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import React, { useEffect, useState } from 'react';
import { Alert, Pressable, StyleSheet, Text, View } from 'react-native';
import { colors, fonts, radius, space } from '@/constants/theme';
import { canAnswerStatusCheck } from '@/services/permissions';
import { getFamilyLinks } from '@/services/profiles';
import { answerStatusCheck, isAwaitingAnswer } from '@/services/statusCheck';
import { useT } from '@/state/language';
import { useSession } from '@/state/session';
import { useShortlist } from '@/state/shortlist';
import type { CheckAnswer, FamilyLink } from '@/types/domain';
import { Button, styles } from './ui';

/**
 * Top of Matches. Two jobs, only for the candidate and family (never friends/well-wishers):
 *   - the quarterly "Are you still looking?" question with its three answers (services/statusCheck.ts);
 *   - otherwise, when the profile is paused or marked married, one line saying others can't see it (opens Settings).
 */
export function StillLookingCard() {
  const router = useRouter();
  const t = useT();
  const { session, activeProfile: p, refresh } = useSession();
  const { refresh: refreshBell } = useShortlist();
  const [links, setLinks] = useState<FamilyLink[] | null>(null);
  const [busy, setBusy] = useState<CheckAnswer | null>(null);

  useEffect(() => {
    if (p) getFamilyLinks(p.id).then(setLinks);
  }, [p]);

  if (!session || !p || !links || !canAnswerStatusCheck(session.userId, { profile: p, links })) return null;

  const self = p.candidateUserId === session.userId;
  const name = p.fullName.split(' ')[0];

  if (!isAwaitingAnswer(p)) {
    if (p.status !== 'paused' && p.status !== 'married') return null;
    return (
      <Pressable
        onPress={() => router.push('/settings')}
        accessibilityRole="button"
        style={({ pressed }) => [s.banner, pressed && { opacity: 0.85 }]}
      >
        <Ionicons name={p.status === 'married' ? 'heart-outline' : 'pause-circle-outline'} size={20} color={colors.muted} />
        <Text style={[styles.body, { flex: 1, color: colors.muted }]}>
          {t(p.status === 'married' ? 'Marked as married. Other families can’t see the profile.' : 'Profile paused. Other families can’t see it.')}
        </Text>
        <Ionicons name="chevron-forward" size={18} color={colors.muted} />
      </Pressable>
    );
  }

  const groom = p.gender === 'female';
  const question = self
    ? t(groom ? 'Are you still looking for a groom?' : 'Are you still looking for a bride?')
    : t(groom ? 'Are you still looking for a groom for {name}?' : 'Are you still looking for a bride for {name}?', { name });

  async function answer(a: CheckAnswer) {
    if (!session || !p) return;
    setBusy(a);
    try {
      await answerStatusCheck(session.userId, p.id, a);
      await Promise.all([refresh(), refreshBell()]);
      if (a === 'married') router.push('/married');
    } catch (e) {
      Alert.alert(t('Couldn’t do that'), e instanceof Error ? t(e.message) : String(e));
    } finally {
      setBusy(null);
    }
  }

  return (
    <View style={s.card}>
      <Text style={s.title}>{question}</Text>
      <Text style={[styles.body, { color: colors.muted }]}>
        {p.status === 'paused'
          ? t('The profile is paused because we didn’t hear back. Tap Still looking to show it again.')
          : t('We ask every few months, so families only see people who are still looking.')}
      </Text>
      <Button title={t('Still looking')} onPress={() => answer('still_looking')} loading={busy === 'still_looking'} disabled={busy != null} />
      <View style={{ gap: space(2) }}>
        <Button
          title={t('Got married 🎉')}
          variant="secondary"
          onPress={() => answer('married')}
          loading={busy === 'married'}
          disabled={busy != null}
        />
        <Button
          title={t('Pause for now')}
          variant="secondary"
          onPress={() => answer('paused')}
          loading={busy === 'paused'}
          disabled={busy != null}
        />
      </View>
    </View>
  );
}

const s = StyleSheet.create({
  card: {
    gap: space(3),
    padding: space(4),
    borderRadius: radius.md,
    backgroundColor: colors.accentSoft,
    borderWidth: 1,
    borderColor: colors.accent,
  },
  title: { fontFamily: fonts.display, fontSize: 24, lineHeight: 28, color: colors.primaryDark },
  banner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space(3),
    minHeight: 52,
    paddingHorizontal: space(4),
    borderRadius: radius.md,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
  },
});
