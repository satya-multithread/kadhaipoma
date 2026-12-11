import Constants from 'expo-constants';
import { USE_MOCKS } from './config';
import { supabase } from './supabase';

/**
 * What the phone (services/chat.ts) and web (services/cometchatWeb.ts) chats share, with no CometChat kit in it.
 *
 * Nothing secret is in the app: the App ID and region are public (app.json → extra.cometchat). The `chat-token`
 * Edge Function logs the signed-in user in with a per-user auth token; the `chat-open` Edge Function checks the
 * invite is accepted and the caller is family (not a well-wisher), then makes the family group and its members.
 * Users never create or join groups themselves. A group opens from the other family's profile or from Inbox →
 * Active chats, which lists conversations (founder, 2026-12-11; services/chatInbox.ts), both through
 * app/conversation/[id].tsx. Phones and the web app use the same groups, so they see the same
 * conversation.
 */

interface ChatConfig {
  appId: string;
  region: string;
}

const config = (Constants.expoConfig?.extra?.cometchat ?? {}) as Partial<ChatConfig>;

export const CHAT_APP_ID = config.appId ?? '';
export const CHAT_REGION = config.region ?? '';

/** True when CometChat can be used (Supabase mode with the App ID set); demo-data mode keeps the Supabase chat. */
export const chatAvailable = !USE_MOCKS && !!CHAT_APP_ID && !!CHAT_REGION;

interface FunctionError {
  error?: string;
}

export interface ChatToken {
  uid: string;
  authToken: string;
}

export async function callChatFunction<T>(name: 'chat-token' | 'chat-open', body: object): Promise<T> {
  const { data, error } = await supabase().functions.invoke<T & FunctionError>(name, { body });
  if (error) {
    const context = (error as { context?: Response }).context;
    const detail = context ? ((await context.json().catch(() => ({}))) as FunctionError).error : undefined;
    throw new Error(detail ?? 'Chat isn’t available right now. Please try again.');
  }
  if (!data) throw new Error('Chat isn’t available right now. Please try again.');
  if (data.error) throw new Error(data.error);
  return data;
}

/** The family group id for an accepted invite, after chat-open's checks. */
export async function openFamilyGroup(myProfileId: string, otherProfileId: string): Promise<string> {
  const { guid } = await callChatFunction<{ guid: string }>('chat-open', { myProfileId, otherProfileId });
  return guid;
}
