import { Redirect, useRouter } from 'expo-router';
import React, { useEffect, useState } from 'react';
import { ActivityIndicator } from 'react-native';
import { StepFlow } from '@/components/StepFlow';
import { colors, space } from '@/constants/theme';
import { canAddChildProfile } from '@/services/permissions';
import { ADD_CHILD_STEPS, type OnboardingAnswers } from '@/services/onboardingScript';
import { addChildProfile, myFamilyLinks } from '@/services/profiles';
import { useLanguage } from '@/state/language';
import { useSession } from '@/state/session';
import type { FamilyLink } from '@/types/domain';
import { onboardingStartSchema } from '@/types/schemas';

/**
 * "Add another son or daughter" (Settings → Account): a parent who already runs one profile starts another on the
 * same account. The same short questions as sign-up (son or daughter, name), then birth details, then the app switches
 * to the new profile and "Acting for ▾" appears in the tab headers.
 */
export default function AddChildChat() {
  const router = useRouter();
  const { session, account, profiles, refresh, setActiveProfileId } = useSession();
  const { lang, t } = useLanguage();
  const [links, setLinks] = useState<FamilyLink[] | null>(null);

  useEffect(() => {
    if (session) myFamilyLinks(session.userId).then(setLinks);
  }, [session]);

  if (!session || !links) return <ActivityIndicator color={colors.primary} style={{ marginTop: space(10) }} />;
  if (!canAddChildProfile(account, links)) return <Redirect href="/settings" />;

  // We already know the parent's name, and whether they're the father or mother from the profile they run.
  const parent = links.find((l) => l.relationship === 'father' || l.relationship === 'mother');
  // The new son or daughter shares the family's religion (services/community.ts), so it isn't asked again.
  const religion = profiles.find((p) => p.religion)?.religion;
  const initial: OnboardingAnswers = { guardianName: account?.fullName, relationship: parent?.relationship, religion };

  return (
    <StepFlow
      steps={ADD_CHILD_STEPS}
      initialAnswers={initial}
      draftKey={`addchild:${session.userId}`}
      intro={
        lang === 'ta'
          ? ['இன்னொரு சுயவிவரத்தை அமைப்போம். 🙏', 'இரண்டு கேள்விகள், பிறகு பிறப்பு விவரங்கள்.']
          : ['Let’s set up another profile. 🙏', 'Just two questions, then the birth details.']
      }
      outro={lang === 'ta' ? ['நன்றி! 🎉', 'அடுத்து பிறப்பு விவரங்கள்.'] : ['Thank you! 🎉', 'Next come the birth details.']}
      onComplete={async (a) => {
        const parsed = onboardingStartSchema.safeParse(a);
        if (!parsed.success) throw new Error(t('Something was missed. Please go back and start again.'));
        const p = await addChildProfile(session.userId, parsed.data);
        await refresh();
        setActiveProfileId(p.id); // everything now follows the new profile
      }}
      doneTitle={t('Add birth details →')}
      onDone={() => router.replace('/add-child/birth')}
    />
  );
}
