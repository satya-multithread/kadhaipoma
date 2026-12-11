import { chatAvailable } from './chatFunctions';

/**
 * Web: the family conversation runs on CometChat's React UI Kit (services/cometchatWeb.ts). The kit is large, so
 * it loads only when a conversation opens (components/FamilyChat.web.tsx), and nothing here imports it: chat starts
 * when the conversation opens, and that module registers its sign-out here. Same functions as services/chat.ts.
 */
export { chatAvailable };

let end: (() => Promise<void>) | null = null;

/** Called by services/cometchatWeb.ts when it loads. */
export function registerChatSignOut(fn: () => Promise<void>): void {
  end = fn;
}

/** Chat logs in when a conversation first opens (services/cometchatWeb.ts). */
export async function startChat(userId: string): Promise<string> {
  return userId;
}

/** On sign-out. Nothing to do if chat was never opened in this tab. */
export async function endChat(): Promise<void> {
  await end?.();
}
