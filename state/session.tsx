import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import * as auth from '@/services/auth';
import { findInviteByCode, findInviteFor } from '@/services/family';
import { getAccount, listProfilesForUser } from '@/services/profiles';
import { markActive } from '@/services/statusCheck';
import type { Account, PendingInvite, Profile, Session, SignInMethod } from '@/types/domain';

/**
 * Who is signed in, their account (role + onboarding step) and the profiles they can act for.
 * The root layout's gate reads `status` and `account.onboardingStep` to decide which route group to show.
 * Mock mode keeps this in memory only; Supabase mode restores the saved session on launch.
 */
interface SessionContextValue {
  status: 'signedOut' | 'signedIn';
  session: Session | null;
  account: Account | null;
  /** Profiles this user can act for (a guardian may have several). */
  profiles: Profile[];
  activeProfile: Profile | null;
  /** For someone signing in for the first time: the family invite waiting for their phone/email. */
  pendingInvite: PendingInvite | null;
  /** Identifier waiting for its OTP, kept here rather than in route params. */
  pendingSignIn: { method: SignInMethod; value: string } | null;
  setPendingSignIn: (p: { method: SignInMethod; value: string } | null) => void;
  completeSignIn: (session: Session) => Promise<void>;
  refresh: () => Promise<void>;
  setActiveProfileId: (id: string) => void;
  /** For someone joining with an invite code: looks it up and holds it as their pending invite. Throws why not. */
  redeemCode: (code: string) => Promise<void>;
  signOut: () => Promise<void>;
}

const SessionContext = createContext<SessionContextValue | null>(null);

export function SessionProvider({ children }: { children: React.ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [account, setAccount] = useState<Account | null>(null);
  const [profiles, setProfiles] = useState<Profile[]>([]);
  const [activeProfileId, setActiveProfileId] = useState<string | null>(null);
  const [pendingSignIn, setPendingSignIn] = useState<SessionContextValue['pendingSignIn']>(null);
  const [pendingInvite, setPendingInvite] = useState<PendingInvite | null>(null);
  const [restoring, setRestoring] = useState(true);

  const load = useCallback(async ({ userId, identifier }: Session) => {
    // Signing in / opening the app counts as activity for the quarterly "still looking?" check.
    await markActive(userId);
    const [acc, profs] = await Promise.all([getAccount(userId), listProfilesForUser(userId)]);
    setPendingInvite(acc ? null : await findInviteFor(identifier));
    setAccount(acc);
    setProfiles(profs);
    setActiveProfileId((current) => (current && profs.some((p) => p.id === current) ? current : (profs[0]?.id ?? null)));
  }, []);

  const completeSignIn = useCallback(
    async (s: Session) => {
      await load(s);
      setPendingSignIn(null);
      setSession(s); // set last, so the gate sees the loaded account in the same render
    },
    [load],
  );

  const clear = useCallback(() => {
    setSession(null);
    setAccount(null);
    setProfiles([]);
    setActiveProfileId(null);
    setPendingInvite(null);
  }, []);

  // Supabase mode: pick up the session saved on this phone, and follow the server signing the user out.
  useEffect(() => {
    let alive = true;
    auth
      .restoreSession()
      .then(async (s) => {
        if (s && alive) await completeSignIn(s);
      })
      .catch((e: unknown) => console.warn('Could not restore the session:', e instanceof Error ? e.message : e))
      .finally(() => alive && setRestoring(false));
    const off = auth.onSignedOut(clear);
    return () => {
      alive = false;
      off();
    };
  }, [completeSignIn, clear]);

  const refresh = useCallback(async () => {
    if (session) await load(session);
  }, [session, load]);

  const redeemCode = useCallback(async (code: string) => {
    setPendingInvite(await findInviteByCode(code));
  }, []);

  const signOut = useCallback(async () => {
    await auth.signOut();
    clear();
  }, [clear]);

  const value = useMemo<SessionContextValue>(
    () => ({
      status: session ? 'signedIn' : 'signedOut',
      session,
      account,
      profiles,
      activeProfile: profiles.find((p) => p.id === activeProfileId) ?? null,
      pendingInvite,
      pendingSignIn,
      setPendingSignIn,
      completeSignIn,
      refresh,
      setActiveProfileId,
      redeemCode,
      signOut,
    }),
    [session, account, profiles, activeProfileId, pendingInvite, pendingSignIn, completeSignIn, refresh, redeemCode, signOut],
  );

  // Nothing to show until we know whether this phone is already signed in.
  if (restoring) return null;
  return <SessionContext.Provider value={value}>{children}</SessionContext.Provider>;
}

export function useSession() {
  const ctx = useContext(SessionContext);
  if (!ctx) throw new Error('useSession must be used inside <SessionProvider>');
  return ctx;
}
