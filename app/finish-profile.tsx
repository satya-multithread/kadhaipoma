import { useLocalSearchParams, useRouter } from 'expo-router';
import React from 'react';
import { StepFlow } from '@/components/StepFlow';
import { FINISH_INTRO, FINISH_OUTRO, FINISH_STEPS, type OnboardingAnswers } from '@/services/onboardingScript';
import { completeProfileDetails } from '@/services/profiles';
import { useLanguage } from '@/state/language';
import { useSession } from '@/state/session';
import { profileDetailsSchema } from '@/types/schemas';

/**
 * "Finish the profile": the essentials not asked at sign-up (marital status, religion and caste preference,
 * languages, city, education, work, height, food), then the interests screen. Opened the first time someone
 * sends an interest or scans a wedding invitation, or from the Matches and Profile tabs.
 */
export default function FinishProfileScreen() {
  const router = useRouter();
  /** Where to carry on afterwards, e.g. the Send interest screen that opened this. */
  const { then } = useLocalSearchParams<{ then?: string }>();
  const { session, activeProfile, refresh } = useSession();
  const { lang, t } = useLanguage();
  if (!session || !activeProfile) return null;

  // Only the wording needs these: "Where does Meena work?" vs "Where do you work?".
  const known: OnboardingAnswers = {
    profileFor: activeProfile.candidateUserId === session.userId ? 'self' : 'relative',
    fullName: activeProfile.fullName,
    gender: activeProfile.gender,
    // Asked at sign-up now (or on app/community.tsx for older profiles), so it isn't asked again here.
    religion: activeProfile.religion,
    // Asked at sign-up since 2026-12-11; older profiles are asked in the Community section.
    motherTongue: activeProfile.motherTongue,
    // Not asked while only one religion is served.
    partnerReligion: activeProfile.partnerReligion ?? 'same',
  };

  return (
    <StepFlow
      steps={FINISH_STEPS}
      draftKey={`finish:${activeProfile.id}`}
      intro={FINISH_INTRO(known, lang)}
      outro={FINISH_OUTRO(lang)}
      initialAnswers={known}
      onComplete={async (a) => {
        const parsed = profileDetailsSchema.safeParse(a);
        if (!parsed.success) throw new Error(t('Something was missed. Please go back and start again.'));
        await completeProfileDetails(session.userId, activeProfile.id, parsed.data);
        await refresh();
      }}
      doneTitle={t('Next: add a photo →')}
      onDone={() => router.replace({ pathname: '/finish-photo', params: then ? { then } : {} })}
    />
  );
}
