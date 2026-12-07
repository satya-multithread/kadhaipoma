import { type Href, useRouter } from 'expo-router';
import { useCallback } from 'react';
import { hasFullDetails } from '@/services/profiles';
import { useSession } from './session';

/**
 * Sign-up is short (name, bride/groom, birth details), so the rest of the essentials are asked the first time
 * someone does something the other family will see: send an interest or scan a wedding invitation.
 * `go(href)` opens `href` straight away once the profile is finished, otherwise "Finish the profile" first, which
 * then carries on to `href`.
 */
export function useFinishFirst() {
  const router = useRouter();
  const { activeProfile } = useSession();
  const ready = activeProfile ? hasFullDetails(activeProfile) : false;
  const go = useCallback(
    (href: string) => {
      if (ready) router.push(href as Href);
      else router.push({ pathname: '/finish-profile', params: { then: href } });
    },
    [ready, router],
  );
  return { ready, go };
}
