import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import React, { useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { Button, styles } from '@/components/ui';
import { colors, fonts, space } from '@/constants/theme';
import { saveMarriedThroughUs } from '@/services/statusCheck';
import { useT } from '@/state/language';
import { useSession } from '@/state/session';

/**
 * After "Got married" (quarterly check): congratulations, the profile is now hidden, and one optional question,
 * "Was it through Kadhaipoma?". Undo lives in Settings → Matching.
 */
export default function MarriedScreen() {
  const router = useRouter();
  const t = useT();
  const { session, activeProfile: p } = useSession();
  const [answered, setAnswered] = useState<boolean | null>(p?.marriedThroughUs ?? null);

  if (!session || !p) return null;
  const self = p.candidateUserId === session.userId;
  const name = p.fullName.split(' ')[0];

  const answer = (yes: boolean) => {
    setAnswered(yes);
    saveMarriedThroughUs(session.userId, p.id, yes);
  };

  return (
    <ScrollView contentContainerStyle={s.page}>
      <View style={s.icon}>
        <Ionicons name="heart" size={40} color={colors.primary} />
      </View>
      <Text style={s.title}>{t('Congratulations!')}</Text>
      <Text style={[styles.body, s.center]}>
        {self
          ? t('Wishing you a long and happy married life.')
          : t('Wishing {name} a long and happy married life.', { name })}
      </Text>
      <Text style={[styles.body, s.center, { color: colors.muted }]}>
        {t('We’ve taken the profile out of matches and wedding lists. You can undo this in Settings.')}
      </Text>

      <View style={s.ask}>
        {answered == null ? (
          <>
            <Text style={[styles.body, s.center, { fontWeight: '700' }]}>{t('Was it through Kadhaipoma?')}</Text>
            <View style={{ flexDirection: 'row', gap: space(3) }}>
              <Button title={t('Yes')} variant="secondary" onPress={() => answer(true)} style={{ flex: 1 }} />
              <Button title={t('No')} variant="secondary" onPress={() => answer(false)} style={{ flex: 1 }} />
            </View>
          </>
        ) : (
          <Text style={[styles.body, s.center, { color: colors.muted }]}>
            {t(answered ? 'That makes our day. Thank you for telling us.' : 'Thank you for telling us.')}
          </Text>
        )}
      </View>

      <Button title={t('Done')} onPress={() => router.replace('/matches')} />
    </ScrollView>
  );
}

const s = StyleSheet.create({
  page: { flexGrow: 1, justifyContent: 'center', padding: space(6), gap: space(4), backgroundColor: colors.bg },
  icon: {
    alignSelf: 'center',
    width: 88,
    height: 88,
    borderRadius: 44,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.primarySoft,
    borderWidth: 1,
    borderColor: colors.accent,
  },
  title: { fontFamily: fonts.displayBold, fontSize: 36, color: colors.primaryDark, textAlign: 'center' },
  center: { textAlign: 'center' },
  ask: { gap: space(3), paddingVertical: space(4), borderTopWidth: 1, borderBottomWidth: 1, borderColor: colors.border },
});
