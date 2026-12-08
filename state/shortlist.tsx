import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import {
  listReceivedInterests,
  listSentInterests,
  respondToInterest,
  sendInterest as sendInterestService,
} from '@/services/matches';
import { hideProfile, listHidden, unhideProfile } from '@/services/hidden';
import { listNotifications, markNotificationsRead } from '@/services/notifications';
import { type SuggestTarget, canDecideFor, suggestTarget } from '@/services/permissions';
import { getFamilyLinks } from '@/services/profiles';
import {
  listShortlist,
  listSuggestions,
  suggestMatch,
  toggleShortlist as toggleShortlistService,
} from '@/services/shortlists';
import type { AppNotification, DecideRight, SentInterest } from '@/types/domain';
import { useSession } from './session';

/** Where things stand with one other family (shown in the UI as an "invite"). */
export type InviteState = 'none' | 'sent' | 'received' | 'accepted';

/**
 * Favourites (the shortlist), invites sent and received, and the bell, for the profile the user is acting for,
 * shared by every screen (matches feed, match profile, Favourites tab, Invites, Notifications).
 */
interface ShortlistContextValue {
  shortlisted: string[];
  /** Match ids this profile has sent an interest to. */
  sentTo: string[];
  /** The interests themselves, with the reason given. */
  sent: SentInterest[];
  /** Whether this user may send interests for the active profile (null while loading). */
  decide: DecideRight | null;
  /** When this user can't send invites: who their suggestions go to (null when they send invites themselves). */
  suggestTo: SuggestTarget | null;
  /** Suggested matches: match id → who suggested it ("Amma", "Appa" or a first name). */
  suggestedBy: Record<string, string>;
  /** Suggest a match to the one who sends invites (adds it to Favourites with "Suggested by …"). */
  suggest: (matchId: string) => Promise<void>;
  isShortlisted: (matchId: string) => boolean;
  hasSent: (matchId: string) => boolean;
  toggleShortlist: (matchId: string) => Promise<void>;
  /** Sends an interest (with its reason) and adds the profile to the shortlist. */
  sendInterest: (matchId: string, reasons: string[], note: string) => Promise<void>;
  /** Invites other families sent to this profile: waiting, accepted and the ones answered "Not now". */
  received: SentInterest[];
  /** Received invites still waiting for an answer. */
  waiting: SentInterest[];
  inviteState: (matchId: string) => InviteState;
  /** Accept or "Not now" a received invite. */
  respond: (interestId: string, accept: boolean) => Promise<void>;
  notifications: AppNotification[];
  unread: number;
  markAllRead: () => Promise<void>;
  /** Reload invites and the bell (e.g. when a screen comes into focus). */
  refresh: () => Promise<void>;
  /** Profiles this person chose "Don't show" for: Matches, Favourites and Kalyana Virunthu leave them out. */
  hidden: Set<string>;
  /** "Don't show": hides the profile for this person only; nothing else changes (services/hidden.ts). */
  hide: (matchId: string, name: string) => Promise<void>;
  /** The last profile hidden, for the "Hidden · Undo" toast (null once undone or dismissed). */
  lastHidden: { id: string; name: string; at: number } | null;
  /** Undo, or "Show again" from Settings. */
  unhide: (matchId: string) => Promise<void>;
  dismissHidden: () => void;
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
  const [suggestTo, setSuggestTo] = useState<SuggestTarget | null>(null);
  const [suggestedBy, setSuggestedBy] = useState<Record<string, string>>({});
  const [received, setReceived] = useState<SentInterest[]>([]);
  const [notifications, setNotifications] = useState<AppNotification[]>([]);
  const [hidden, setHidden] = useState<Set<string>>(new Set());
  const [lastHidden, setLastHidden] = useState<{ id: string; name: string; at: number } | null>(null);

  useEffect(() => {
    setShortlisted([]);
    setSent([]);
    setDecide(null);
    setSuggestTo(null);
    setSuggestedBy({});
    setReceived([]);
    setNotifications([]);
    setHidden(new Set());
    setLastHidden(null);
    if (!userId || !activeProfile) return;
    let live = true;
    Promise.all([
      listShortlist(activeProfile.id),
      listSentInterests(activeProfile.id),
      getFamilyLinks(activeProfile.id),
      listReceivedInterests(activeProfile.id),
      listNotifications(userId, activeProfile.id),
      listSuggestions(activeProfile.id),
      listHidden(userId),
    ]).then(([list, sentList, links, receivedList, notes, suggestions, hiddenList]) => {
      if (!live) return;
      setShortlisted(list);
      setSent(sentList);
      setDecide(canDecideFor(userId, { profile: activeProfile, links }));
      setSuggestTo(suggestTarget(userId, { profile: activeProfile, links }));
      setSuggestedBy(suggestions);
      setReceived(receivedList);
      setNotifications(notes);
      setHidden(new Set(hiddenList.map((h) => h.id)));
    });
    return () => {
      live = false;
    };
  }, [userId, activeProfile]);

  const toggleShortlist = useCallback(
    async (matchId: string) => {
      if (!userId || !profileId) return;
      setShortlisted(await toggleShortlistService(userId, profileId, matchId));
      setSuggestedBy(await listSuggestions(profileId));
    },
    [userId, profileId],
  );

  const suggest = useCallback(
    async (matchId: string) => {
      if (!userId || !profileId) return;
      setShortlisted(await suggestMatch(userId, profileId, matchId));
      setSuggestedBy(await listSuggestions(profileId));
    },
    [userId, profileId],
  );

  const sendInterest = useCallback(
    async (matchId: string, reasons: string[], note: string) => {
      if (!userId || !profileId) return;
      const interest = await sendInterestService(userId, profileId, matchId, { reasons, note });
      setSent((s) => (s.some((i) => i.id === interest.id) ? s : [...s, interest]));
      if (!shortlisted.includes(matchId)) setShortlisted(await toggleShortlistService(userId, profileId, matchId));
    },
    [userId, profileId, shortlisted],
  );

  const refresh = useCallback(async () => {
    if (!userId || !profileId) return;
    const [sentList, receivedList, notes] = await Promise.all([
      listSentInterests(profileId),
      listReceivedInterests(profileId),
      listNotifications(userId, profileId),
    ]);
    setSent(sentList);
    setReceived(receivedList);
    setNotifications(notes);
  }, [userId, profileId]);

  const respond = useCallback(
    async (interestId: string, accept: boolean) => {
      if (!userId || !profileId) return;
      await respondToInterest(userId, profileId, interestId, accept);
      await refresh();
    },
    [userId, profileId, refresh],
  );

  const hide = useCallback(
    async (matchId: string, name: string) => {
      if (!userId) return;
      await hideProfile(userId, matchId);
      setHidden((h) => new Set(h).add(matchId));
      setLastHidden({ id: matchId, name, at: Date.now() });
    },
    [userId],
  );

  const unhide = useCallback(
    async (matchId: string) => {
      if (!userId) return;
      await unhideProfile(userId, matchId);
      setLastHidden((l) => (l?.id === matchId ? null : l));
      setHidden((h) => {
        const next = new Set(h);
        next.delete(matchId);
        return next;
      });
    },
    [userId],
  );

  const dismissHidden = useCallback(() => setLastHidden(null), []);

  const markAllRead = useCallback(async () => {
    if (!userId) return;
    const ids = notifications.filter((n) => n.unread).map((n) => n.id);
    if (ids.length === 0) return;
    await markNotificationsRead(userId, ids);
    setNotifications((ns) => ns.map((n) => ({ ...n, unread: false })));
  }, [userId, notifications]);

  const waiting = useMemo(() => received.filter((i) => i.status === 'pending'), [received]);

  const inviteState = useCallback(
    (matchId: string): InviteState => {
      const mine = sent.find((i) => i.toProfileId === matchId);
      const theirs = received.find((i) => i.fromProfileId === matchId);
      if (mine?.status === 'accepted' || theirs?.status === 'accepted') return 'accepted';
      if (theirs?.status === 'pending') return 'received';
      if (mine) return 'sent';
      return 'none';
    },
    [sent, received],
  );

  const value = useMemo<ShortlistContextValue>(
    () => ({
      shortlisted,
      sentTo,
      sent,
      decide,
      suggestTo,
      suggestedBy,
      suggest,
      isShortlisted: (id) => shortlisted.includes(id),
      hasSent: (id) => sentTo.includes(id),
      toggleShortlist,
      sendInterest,
      received,
      waiting,
      inviteState,
      respond,
      notifications,
      unread: notifications.filter((n) => n.unread).length,
      markAllRead,
      refresh,
      hidden,
      hide,
      lastHidden,
      unhide,
      dismissHidden,
    }),
    [
      shortlisted,
      sentTo,
      sent,
      decide,
      suggestTo,
      suggestedBy,
      suggest,
      toggleShortlist,
      sendInterest,
      received,
      waiting,
      inviteState,
      respond,
      notifications,
      markAllRead,
      refresh,
      hidden,
      hide,
      lastHidden,
      unhide,
      dismissHidden,
    ],
  );

  return <ShortlistContext.Provider value={value}>{children}</ShortlistContext.Provider>;
}

export function useShortlist() {
  const ctx = useContext(ShortlistContext);
  if (!ctx) throw new Error('useShortlist must be used inside <ShortlistProvider>');
  return ctx;
}
