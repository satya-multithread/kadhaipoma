import { Ionicons } from '@expo/vector-icons';
import { FEATURES } from '@/constants/features';
import { useRouter } from 'expo-router';
import { Pressable, Text, View } from 'react-native';
import { colors, space } from '@/constants/theme';
import React from 'react';
import { StepFlow } from '@/components/StepFlow';
import { BOT_INTRO, BOT_OUTRO, START_STEPS } from '@/services/onboardingScript';
import { createAccountAndProfile } from '@/services/profiles';
import { useLanguage } from '@/state/language';
import { useSession } from '@/state/session';
import { onboardingStartSchema } from '@/types/schemas';

/**
 * Sign-up questions, one per screen: only who the profile is for, the name(s), bride/groom and religion. A religion
 * we don't serve yet stops here, before any profile is made, and opens app/community.tsx (services/community.ts).
 * Birth details and matches come next;
 * the other essentials wait for "Finish the profile" (app/finish).
 */
export default function BasicsChat() {
  const router = useRouter();
  const { session, refresh } = useSession();
  const { lang, t } = useLanguage();

  return (
    <View style={{ flex: 1 }}>
      {/* Someone who was sent a family invite code joins in one short step instead of the questions (switched off for now). */}
      {FEATURES.familyInviteCode && (
      <Pressable
        onPress={() => router.push('/join')}
        accessibilityRole="button"
        style={({ pressed }) => ({
          flexDirection: 'row',
          alignItems: 'center',
          gap: space(2),
          minHeight: 44,
          paddingHorizontal: space(4),
          backgroundColor: colors.accentSoft,
          opacity: pressed ? 0.7 : 1,
        })}
      >
        <Ionicons name="key-outline" size={16} color={colors.accentInk} />
        <Text style={{ flex: 1, color: colors.accentInk, fontSize: 14, fontWeight: '600' }}>
          {t('Got an invite code from family?')}
        </Text>
        <Ionicons name="chevron-forward" size={16} color={colors.accentInk} />
      </Pressable>
      )}
      <StepFlow
        steps={START_STEPS}
        draftKey={session ? `start:${session.userId}` : undefined}
        intro={BOT_INTRO(lang)}
        outro={BOT_OUTRO(lang)}
        onComplete={async (a) => {
          if (!session) throw new Error(t('Please sign in again.'));
          const parsed = onboardingStartSchema.safeParse(a);
          if (!parsed.success) throw new Error(t('Something was missed. Please go back and start again.'));
          await createAccountAndProfile(session.userId, parsed.data);
          await refresh();
        }}
        doneTitle={t('Add birth details →')}
        onDone={() => router.replace('/birth')}
        onStop={(a) => router.push({ pathname: '/community', params: { religion: a.religion ?? '' } })}
      />
    </View>
  );
}
