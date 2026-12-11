import { Ionicons } from '@expo/vector-icons';
import { FEATURES } from '@/constants/features';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { Pressable, Text, View } from 'react-native';
import { colors, space } from '@/constants/theme';
import React from 'react';
import { MissingAnswer, StepFlow } from '@/components/StepFlow';
import { profileForAtSignUp, rememberProfileFor } from '@/services/onboardingFlow';
import { BOT_INTRO, BOT_OUTRO, type OnboardingAnswers, START_STEPS } from '@/services/onboardingScript';
import { createAccountAndProfile, updateStartAnswers } from '@/services/profiles';
import { useLanguage } from '@/state/language';
import { useSession } from '@/state/session';
import { onboardingStartSchema } from '@/types/schemas';

/** The questions the sign-up review can open on their own (app/(onboarding)/birth.tsx). */
const EDITABLE = ['fullName', 'gender', 'religion', 'motherTongue'];

/**
 * Before checking: drops empty answers and ones that don't apply ("Myself" has no guardian name or relationship),
 * so a value left over from a changed answer can't fail the sign-up.
 */
function cleanStart(a: OnboardingAnswers): OnboardingAnswers {
  const out = Object.fromEntries(
    Object.entries(a).filter(([, v]) => !(v === undefined || (typeof v === 'string' && !v.trim()))),
  ) as OnboardingAnswers;
  if (out.profileFor === 'self') {
    delete out.guardianName;
    delete out.relationship;
  }
  return out;
}

/** The question to ask again for a field that failed the check. */
function stepFor(path: PropertyKey | undefined, a: OnboardingAnswers): string {
  if (path === 'guardianName' || path === 'relationship' || path === 'fullName' || path === 'gender') return path;
  if (path === 'religion' || path === 'motherTongue' || path === 'profileFor') return path;
  // The guardian rule has no field: whichever of its two answers is missing.
  return a.guardianName ? 'relationship' : 'guardianName';
}

/**
 * Sign-up questions, one per screen: only who the profile is for, the name(s), bride/groom and religion. A religion
 * we don't serve yet stops here, before any profile is made, and opens app/community.tsx (services/community.ts).
 * Birth details and matches come next;
 * the other essentials wait for "Finish the profile" (app/finish).
 */
export default function BasicsChat() {
  const router = useRouter();
  const { session, account, activeProfile, refresh } = useSession();
  const { lang, t } = useLanguage();
  const { edit } = useLocalSearchParams<{ edit?: string }>();

  // From the sign-up review: just this one question, saved on the profile already made, then back to the review.
  if (edit && EDITABLE.includes(edit) && activeProfile) {
    const known: OnboardingAnswers = {
      // For the wording ("What’s your daughter’s full name?"); after a reload, a parent's child by gender.
      profileFor:
        profileForAtSignUp() ??
        (account?.role === 'candidate' ? 'self' : activeProfile.gender === 'female' ? 'daughter' : 'son'),
      fullName: activeProfile.fullName,
      gender: activeProfile.gender,
      religion: activeProfile.religion,
      motherTongue: activeProfile.motherTongue,
    };
    return (
      <StepFlow
        // Asked even though it has an answer (the gender question normally shows only while it has none).
        steps={START_STEPS.filter((st) => st.id === edit).map((st) => ({ ...st, when: undefined }))}
        initialAnswers={known}
        intro={[]}
        outro={[t('Saving…')]}
        autoFinish
        onComplete={async (a) => {
          if (!session) throw new Error(t('Please sign in again.'));
          await updateStartAnswers(session.userId, activeProfile.id, {
            fullName: a.fullName,
            gender: a.gender,
            religion: a.religion,
            motherTongue: a.motherTongue,
          });
          await refresh();
        }}
        doneTitle={t('Save')}
        onDone={() => (router.canGoBack() ? router.back() : router.replace('/birth'))}
        onStop={(a) => router.push({ pathname: '/community', params: { religion: a.religion ?? '' } })}
      />
    );
  }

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
        autoFinish
        onComplete={async (answers) => {
          if (!session) throw new Error(t('Please sign in again.'));
          const a = cleanStart(answers);
          const parsed = onboardingStartSchema.safeParse(a);
          if (!parsed.success) {
            console.warn('Sign-up answers failed the check', parsed.error.issues);
            throw new MissingAnswer(stepFor(parsed.error.issues[0]?.path[0], a));
          }
          rememberProfileFor(parsed.data.profileFor);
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
