import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { sendInterest as sendInterestService, listSentInterests } from '@/services/matches';
import { canDecideFor } from '@/services/permissions';
import { getFamilyLinks } from '@/services/profiles';
import { listShortlist, toggleShortlist as toggleShortlistService } from '@/services/shortlists';
import type { DecideRight, SentInterest } from '@/types/domain';
import { useSession } from './session';

/**
 * Shortlist and sent interests for the profile the user is acting for, shared by every screen
 * (matches feed, match profile, Shortlist tab).
 */
interface ShortlistContextValue {
  shortlisted: string[];
  /** Match ids this profile has sent an interest to. */
  sentTo: string[];
  /** The interests themselves, with the reason given. */
  sent: SentInterest[];
  /** Whether this user may send interests for the active profile (null while loading). */
  decide: DecideRight | null;
  isShortlisted: (matchId: string) => boolean;
  hasSent: (matchId: string) => boolean;
  toggleShortlist: (matchId: string) => Promise<void>;
  /** Sends an interest (with its reason) and adds the profile to the shortlist. */
  sendInterest: (matchId: string, reason: string, note?: string) => Promise<void>;
}

const ShortlistContext = createContext<ShortlistContextValue | null>(null);

export function ShortlistProvider({ children }: { children: React.ReactNode }) {
  const { session, activeProfile } = useSession();
  const userId = session?.userId ?? null;
  const profileId = activeProfile?.id ?? null;
  const [shortlisted, setShortlisted] = useState<string[]>([]);
  const [sent, setSent] = useState<SentInterest[]>([]);
  const sentTo = useMemo(() => sent.map((i) => i.toProfileId), [sent]);
  const [decide, setDecide] = useState<DecideRight | null>(null);

  useEffect(() => {
    setShortlisted([]);
    setSent([]);
    setDecide(null);
    if (!userId || !activeProfile) return;
    let live = true;
    Promise.all([listShortlist(activeProfile.id), listSentInterests(activeProfile.id), getFamilyLinks(activeProfile.id)]).then(
      ([list, sentList, links]) => {
        if (!live) return;
        setShortlisted(list);
        setSent(sentList);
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
    async (matchId: string, reason: string, note?: string) => {
      if (!userId || !profileId) return;
      const interest = await sendInterestService(userId, profileId, matchId, { reason, note });
      setSent((s) => (s.some((i) => i.id === interest.id) ? s : [...s, interest]));
      if (!shortlisted.includes(matchId)) setShortlisted(await toggleShortlistService(userId, profileId, matchId));
    },
    [userId, profileId, shortlisted],
  );

  const value = useMemo<ShortlistContextValue>(
    () => ({
      shortlisted,
      sentTo,
      sent,
      decide,
      isShortlisted: (id) => shortlisted.includes(id),
      hasSent: (id) => sentTo.includes(id),
      toggleShortlist,
      sendInterest,
    }),
    [shortlisted, sentTo, sent, decide, toggleShortlist, sendInterest],
  );

  return <ShortlistContext.Provider value={value}>{children}</ShortlistContext.Provider>;
}

export function useShortlist() {
  const ctx = useContext(ShortlistContext);
  if (!ctx) throw new Error('useShortlist must be used inside <ShortlistProvider>');
  return ctx;
}
