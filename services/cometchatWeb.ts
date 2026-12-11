import { CometChat } from '@cometchat/chat-sdk-javascript';
import { CometChatLocalize, CometChatUIKit } from '@cometchat/chat-uikit-react';
import { CHAT_WEB_TA } from '@/constants/chatWebStrings.ta';
import { registerChatSignOut } from './chat.web';
import {
  CHAT_APP_ID,
  CHAT_REGION,
  callChatFunction,
  chatAvailable,
  openFamilyGroup,
  type ChatToken,
} from './chatFunctions';

/**
 * The family conversation in the web app: CometChat's React UI Kit, on the same family groups and the same
 * chat-token / chat-open Edge Functions as the phones (services/chat.ts), so both see one conversation.
 * Only loaded on the web, and only when a conversation opens (components/FamilyChat.web.tsx), so the rest of the
 * web app doesn't carry the kit.
 */

// The kit's Tamil, registered once before any CometChatProvider mounts (it reuses this shared instance).
const localize = CometChatLocalize.getSharedInstance() ?? new CometChatLocalize({ language: 'en-us' });
CometChatLocalize.setSharedInstance(localize);
localize.addTranslation({ ta: CHAT_WEB_TA });

// init must finish before login, and login before any chat component renders, so both are cached promises.
let initPromise: Promise<void> | null = null;
let loginPromise: Promise<string> | null = null;

function init(): Promise<void> {
  if (!chatAvailable) return Promise.reject(new Error('Chat isn’t available in demo mode.'));
  if (!initPromise) {
    initPromise = CometChatUIKit.initFromSettings({
      appId: CHAT_APP_ID,
      region: CHAT_REGION,
      chatSDK: {
        // No online dots: families shouldn't see when other people are on the app.
        presenceSubscription: { type: CometChat.AppSettings.SUBSCRIPTION_TYPE_NONE },
        autoEstablishSocketConnection: true,
      },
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
  const token = await callChatFunction<ChatToken>('chat-token', {});
  if (token.uid !== uid) throw new Error('Please sign in again.');
  try {
    await CometChatUIKit.loginWithAuthToken(token.authToken);
  } catch {
    // A token can be refused once (expired or revoked): fetch a fresh one and try again.
    const fresh = await callChatFunction<ChatToken>('chat-token', {});
    await CometChatUIKit.loginWithAuthToken(fresh.authToken);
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
  return CometChat.getGroup(await openFamilyGroup(myProfileId, otherProfileId));
}

/** On sign-out: leave chat so the next person on this computer never sees these messages. */
export async function endChat(): Promise<void> {
  const wasStarted = !!loginPromise;
  loginPromise = null;
  if (!initPromise || !wasStarted) return;
  await CometChatUIKit.logout().catch(() => undefined);
}

registerChatSignOut(endChat);
