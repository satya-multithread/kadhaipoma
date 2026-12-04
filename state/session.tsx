import React, { createContext, useCallback, useContext, useMemo, useState } from 'react';
import * as auth from '@/services/auth';
import { getAccount, listProfilesForUser } from '@/services/profiles';
import type { Account, Profile, Session, SignInMethod } from '@/types/domain';

/**
 * Who is signed in, their account (role + onboarding step) and the profiles they can act for.
 * The root layout's gate reads `status` and `account.onboardingStep` to decide which route group to show.
 * Mock mode keeps this in memory only; Phase 5 restores the Supabase session on launch.
 */
interface SessionContextValue {
  status: 'signedOut' | 'signedIn';
  session: Session | null;
  account: Account | null;
  /** Profiles this user can act for (a guardian may have several). */
  profiles: Profile[];
  activeProfile: Profile | null;
  /** Identifier waiting for its OTP, kept here rather than in route params. */
  pendingSignIn: { method: SignInMethod; value: string } | null;
  setPendingSignIn: (p: { method: SignInMethod; value: string } | null) => void;
  completeSignIn: (session: Session) => Promise<void>;
  refresh: () => Promise<void>;
  setActiveProfileId: (id: string) => void;
  signOut: () => Promise<void>;
}

const SessionContext = createContext<SessionContextValue | null>(null);

export function SessionProvider({ children }: { children: React.ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [account, setAccount] = useState<Account | null>(null);
  const [profiles, setProfiles] = useState<Profile[]>([]);
  const [activeProfileId, setActiveProfileId] = useState<string | null>(null);
  const [pendingSignIn, setPendingSignIn] = useState<SessionContextValue['pendingSignIn']>(null);

  const load = useCallback(async (userId: string) => {
    const [acc, profs] = await Promise.all([getAccount(userId), listProfilesForUser(userId)]);
    setAccount(acc);
    setProfiles(profs);
    setActiveProfileId((current) => (current && profs.some((p) => p.id === current) ? current : (profs[0]?.id ?? null)));
  }, []);

  const completeSignIn = useCallback(
    async (s: Session) => {
      await load(s.userId);
      setPendingSignIn(null);
      setSession(s); // set last, so the gate sees the loaded account in the same render
    },
    [load],
  );

  const refresh = useCallback(async () => {
    if (session) await load(session.userId);
  }, [session, load]);

  const signOut = useCallback(async () => {
    await auth.signOut();
    setSession(null);
    setAccount(null);
    setProfiles([]);
    setActiveProfileId(null);
  }, []);

  const value = useMemo<SessionContextValue>(
    () => ({
      status: session ? 'signedIn' : 'signedOut',
      session,
      account,
      profiles,
      activeProfile: profiles.find((p) => p.id === activeProfileId) ?? null,
      pendingSignIn,
      setPendingSignIn,
      completeSignIn,
      refresh,
      setActiveProfileId,
      signOut,
    }),
    [session, account, profiles, activeProfileId, pendingSignIn, completeSignIn, refresh, signOut],
  );

  return <SessionContext.Provider value={value}>{children}</SessionContext.Provider>;
}

export function useSession() {
  const ctx = useContext(SessionContext);
  if (!ctx) throw new Error('useSession must be used inside <SessionProvider>');
  return ctx;
}
