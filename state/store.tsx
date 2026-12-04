import React, { createContext, useContext, useMemo, useReducer } from 'react';
import type { InterestStatus, WeddingEvent } from '@/types/domain';

/**
 * In-memory state for the v0 wedding-event prototype (events + event interests).
 * Phase 4 replaces this with `services/events.ts` / `services/matches.ts` on the mock database.
 */
interface State {
  events: WeddingEvent[];
  interests: Record<string, InterestStatus>; // attendeeId -> status
}

type Action =
  | { type: 'addEvent'; event: WeddingEvent }
  | { type: 'setVisibility'; eventId: string; visible: boolean }
  | { type: 'setInterest'; attendeeId: string; status: InterestStatus };

/** Same couple on the same date = same wedding, however many guests scan it. */
export function eventKey(e: Pick<WeddingEvent, 'brideName' | 'groomName' | 'date'>) {
  const norm = (s: string) => s.toLowerCase().replace(/[^a-z]/g, '');
  return `${norm(e.brideName)}|${norm(e.groomName)}|${e.date}`;
}

function reducer(state: State, action: Action): State {
  switch (action.type) {
    case 'addEvent': {
      const exists = state.events.some((e) => eventKey(e) === eventKey(action.event));
      return exists ? state : { ...state, events: [action.event, ...state.events] };
    }
    case 'setVisibility':
      return {
        ...state,
        events: state.events.map((e) => (e.id === action.eventId ? { ...e, visibleToOthers: action.visible } : e)),
      };
    case 'setInterest':
      return { ...state, interests: { ...state.interests, [action.attendeeId]: action.status } };
  }
}

const initial: State = { events: [], interests: {} };

const StoreContext = createContext<{ state: State; dispatch: React.Dispatch<Action> } | null>(null);

export function StoreProvider({ children }: { children: React.ReactNode }) {
  const [state, dispatch] = useReducer(reducer, initial);
  const value = useMemo(() => ({ state, dispatch }), [state]);
  return <StoreContext.Provider value={value}>{children}</StoreContext.Provider>;
}

export function useStore() {
  const ctx = useContext(StoreContext);
  if (!ctx) throw new Error('useStore must be used inside <StoreProvider>');
  return ctx;
}
