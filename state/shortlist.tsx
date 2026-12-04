import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { sendInterest as sendInterestService, listSentInterests } from '@/services/matches';
import { canDecideFor } from '@/services/permissions';
import { getFamilyLinks } from '@/services/profiles';
import { listShortlist, toggleShortlist as toggleShortlistService } from '@/services/shortlists';
import type { DecideRight } from '@/types/domain';
import { useSession } from './session';

/**
 * Shortlist and sent interests for the profile the user is acting for, shared by every screen
 * (matches feed, match profile, Shortlist tab).
 */
interface ShortlistContextValue {
  shortlisted: string[];
  /** Match ids this profile has sent an interest to. */
  sentTo: string[];
  /** Whether this user may send interests for the active profile (null while loading). */
  decide: DecideRight | null;
  isShortlisted: (matchId: string) => boolean;
  hasSent: (matchId: string) => boolean;
  toggleShortlist: (matchId: string) => Promise<void>;
  /** Sends an interest and adds the profile to the shortlist. */
  sendInterest: (matchId: string) => Promise<void>;
}

const ShortlistContext = createContext<ShortlistContextValue | null>(null);

export function ShortlistProvider({ children }: { children: React.ReactNode }) {
  const { session, activeProfile } = useSession();
  const userId = session?.userId ?? null;
  const profileId = activeProfile?.id ?? null;
  const [shortlisted, setShortlisted] = useState<string[]>([]);
  const [sentTo, setSentTo] = useState<string[]>([]);
  const [decide, setDecide] = useState<DecideRight | null>(null);

  useEffect(() => {
    setShortlisted([]);
    setSentTo([]);
    setDecide(null);
    if (!userId || !activeProfile) return;
    let live = true;
    Promise.all([listShortlist(activeProfile.id), listSentInterests(activeProfile.id), getFamilyLinks(activeProfile.id)]).then(
      ([list, sent, links]) => {
        if (!live) return;
        setShortlisted(list);
        setSentTo(sent.map((i) => i.toProfileId));
        setDecide(canDecideFor(userId, { profile: activeProfile, links }));
      },
    );
    return () => {
      live = false;
    };
  }, [userId, activeProfile]);

  const toggleShortlist = useCallback(
    async (matchId: string) => {
      if (!userId || !profileId) return;
      setShortlisted(await toggleShortlistService(userId, profileId, matchId));
    },
    [userId, profileId],
  );

  const sendInterest = useCallback(
    async (matchId: string) => {
      if (!userId || !profileId) return;
      await sendInterestService(userId, profileId, matchId);
      setSentTo((s) => (s.includes(matchId) ? s : [...s, matchId]));
      if (!shortlisted.includes(matchId)) setShortlisted(await toggleShortlistService(userId, profileId, matchId));
    },
    [userId, profileId, shortlisted],
  );

  const value = useMemo<ShortlistContextValue>(
    () => ({
      shortlisted,
      sentTo,
      decide,
      isShortlisted: (id) => shortlisted.includes(id),
      hasSent: (id) => sentTo.includes(id),
      toggleShortlist,
      sendInterest,
    }),
    [shortlisted, sentTo, decide, toggleShortlist, sendInterest],
  );

  return <ShortlistContext.Provider value={value}>{children}</ShortlistContext.Provider>;
}

export function useShortlist() {
  const ctx = useContext(ShortlistContext);
  if (!ctx) throw new Error('useShortlist must be used inside <ShortlistProvider>');
  return ctx;
}
