import { CometChat } from '@cometchat/chat-sdk-react-native';
import { CometChatUIKit } from './cometchatKit';
import Constants from 'expo-constants';
import { USE_MOCKS } from './config';
import { supabase } from './supabase';

/**
 * The family conversation on phones runs on CometChat (React Native UI Kit). The web app keeps the Supabase chat
 * (services/chat.web.ts), and so does demo-data mode.
 *
 * Nothing secret is in the app: the App ID and region are public (app.json → extra.cometchat). The `chat-token`
 * Edge Function logs the signed-in user in with a per-user auth token; the `chat-open` Edge Function checks the
 * invite is accepted and the caller is family (not a well-wisher), then makes the family group and its members.
 * Users never create or join groups themselves. There is no chat inbox: a group is only opened from the other
 * family's profile (app/conversation/[id].tsx).
 */

interface ChatConfig {
  appId: string;
  region: string;
}

const config = (Constants.expoConfig?.extra?.cometchat ?? {}) as Partial<ChatConfig>;

/** True when the phone can use CometChat (Supabase mode with the App ID set). */
export const chatAvailable = !USE_MOCKS && !!config.appId && !!config.region;

interface FunctionError {
  error?: string;
}

async function callFunction<T>(name: 'chat-token' | 'chat-open', body: object): Promise<T> {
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

// init must finish before login, and login before any chat component renders (blank screen otherwise), so both
// are cached promises rather than flags.
let initPromise: Promise<void> | null = null;
let loginPromise: Promise<string> | null = null;

function init(): Promise<void> {
  if (!chatAvailable) return Promise.reject(new Error('Chat isn’t available in demo mode.'));
  if (!initPromise) {
    initPromise = CometChatUIKit.initFromSettings({
      appId: config.appId!,
      region: config.region!,
      chatSDK: {
        // No online dots: families shouldn't see when other people are on the app.
        presenceSubscription: { type: CometChat.AppSettings.SUBSCRIPTION_TYPE_NONE },
        autoEstablishSocketConnection: true,
      },
      uiKit: { subscribePresenceForAllUsers: false },
    })
      .then(() => undefined)
      .catch((e: unknown) => {
        initPromise = null;
        throw e;
      });
  }
  return initPromise;
}

async function loginOnce(uid: string): Promise<string> {
  await init();
  const current = await CometChat.getLoggedinUser().catch(() => null);
  if (current?.getUid() === uid) return uid;
  if (current) await CometChatUIKit.logout().catch(() => undefined);
  const token = await callFunction<{ uid: string; authToken: string }>('chat-token', {});
  if (token.uid !== uid) throw new Error('Please sign in again.');
  try {
    await CometChatUIKit.login({ authToken: token.authToken });
  } catch {
    // A token can be refused once (expired or revoked): fetch a fresh one and try again.
    const fresh = await callFunction<{ uid: string; authToken: string }>('chat-token', {});
    await CometChatUIKit.login({ authToken: fresh.authToken });
  }
  return uid;
}

/** Logs the signed-in user into chat (once; again if the user changed). */
export function startChat(userId: string): Promise<string> {
  const uid = userId.toLowerCase();
  if (!loginPromise) {
    loginPromise = loginOnce(uid).catch((e: unknown) => {
      loginPromise = null;
      throw e;
    });
    return loginPromise;
  }
  return loginPromise.then((who) => {
    if (who === uid) return who;
    loginPromise = null;
    return startChat(uid);
  });
}

/** The family group for an accepted invite, ready for the UI Kit. */
export async function openFamilyChat(
  userId: string,
  myProfileId: string,
  otherProfileId: string,
): Promise<CometChat.Group> {
  await startChat(userId);
  const { guid } = await callFunction<{ guid: string }>('chat-open', { myProfileId, otherProfileId });
  return CometChat.getGroup(guid);
}

/** On sign-out: leave chat so the next person on this phone never sees these messages. */
export async function endChat(): Promise<void> {
  const wasStarted = !!loginPromise;
  loginPromise = null;
  if (!initPromise || !wasStarted) return;
  await CometChatUIKit.logout().catch(() => undefined);
}
