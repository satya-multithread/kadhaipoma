import { Redirect } from 'expo-router';
import React from 'react';
import { communityState } from '@/services/community';
import { takeContinueSignUp } from '@/services/onboardingFlow';
import { useSession } from '@/state/session';
import type { Account } from '@/types/domain';

/** Sends the user to the right place for their sign-in and onboarding state. */
export default function Index() {
  const { status, account, activeProfile, pendingInvite } = useSession();
  // A profile whose religion we don't serve yet, or haven't asked (services/community.ts), sees only that screen.
  if (status === 'signedIn' && communityState(activeProfile) !== 'open') return <Redirect href="/community" />;
  // Just past the horoscope at sign-up: carry straight on to the rest of the profile (services/onboardingFlow.ts).
  if (status === 'signedIn' && account?.onboardingStep === 'done' && takeContinueSignUp()) return <Redirect href="/finish-profile" />;
  return <Redirect href={homeFor(status === 'signedIn', account, pendingInvite != null)} />;
}

function homeFor(signedIn: boolean, account: Account | null, invited: boolean) {
  if (!signedIn) return '/welcome' as const;
  switch (account?.onboardingStep) {
    case undefined: // no account yet → invited family join in one short step; everyone else starts the bot
      return invited ? ('/join' as const) : ('/basics' as const);
    case 'basics':
      return '/basics' as const;
    case 'birth':
      return '/birth' as const;
    case 'horoscope':
      return '/horoscope' as const;
    case 'done':
      return '/matches' as const;
  }
}
