import type { OnboardingAnswers } from './onboardingScript';

/**
 * Answers given so far in an onboarding chat, saved after every answer so leaving halfway (the back button, a
 * phone call, closing the app) carries on where they stopped instead of starting again (founder, 2026-12-06).
 *
 * Keyed per chat: `start:<userId>` for sign-up, `finish:<profileId>` for "Finish the profile".
 * Mock mode keeps drafts in memory, so they last until the app reloads. Phase 5: save them on the device
 * (sign-up, before an account exists) and in a `profile_drafts` row (Finish the profile), so they survive a restart.
 */
export interface ChatAnswer {
  /** What was tapped or typed, to prefill the box when they change it. */
  raw: string | string[];
  /** What their bubble shows. */
  shown: string;
}

export interface ChatDraft {
  answers: OnboardingAnswers;
  answered: Record<string, ChatAnswer>;
}

const drafts = new Map<string, ChatDraft>();

export function loadChatDraft(key: string): ChatDraft | null {
  return drafts.get(key) ?? null;
}

export function saveChatDraft(key: string, draft: ChatDraft): void {
  drafts.set(key, draft);
}

export function clearChatDraft(key: string): void {
  drafts.delete(key);
}
