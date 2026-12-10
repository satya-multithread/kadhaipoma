/**
 * Web: the family conversation uses the Supabase chat (services/conversations.ts); the CometChat React Native
 * UI Kit is phone-only (services/chat.ts). Same functions, so shared code doesn't change.
 */
export const chatAvailable = false;

export async function startChat(userId: string): Promise<string> {
  return userId;
}

export async function endChat(): Promise<void> {}
