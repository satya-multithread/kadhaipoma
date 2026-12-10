import { CometChat } from '@cometchat/chat-sdk-react-native';
import {
  CHAT_APP_ID,
  CHAT_REGION,
  callChatFunction,
  chatAvailable,
  openFamilyGroup,
  type ChatToken,
} from './chatFunctions';
import { CometChatUIKit } from './cometchatKit';

/**
 * The family conversation on phones: CometChat's React Native UI Kit. The web app uses CometChat's React UI Kit
 * (services/chat.web.ts), on the same family groups. Demo-data mode keeps the Supabase chat. See chatFunctions.ts.
 */

export { chatAvailable };

// init must finish before login, and login before any chat component renders (blank screen otherwise), so both
// are cached promises rather than flags.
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
  const token = await callChatFunction<ChatToken>('chat-token', {});
  if (token.uid !== uid) throw new Error('Please sign in again.');
  try {
    await CometChatUIKit.login({ authToken: token.authToken });
  } catch {
    // A token can be refused once (expired or revoked): fetch a fresh one and try again.
    const fresh = await callChatFunction<ChatToken>('chat-token', {});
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
  return CometChat.getGroup(await openFamilyGroup(myProfileId, otherProfileId));
}

/** On sign-out: leave chat so the next person on this phone never sees these messages. */
export async function endChat(): Promise<void> {
  const wasStarted = !!loginPromise;
  loginPromise = null;
  if (!initPromise || !wasStarted) return;
  await CometChatUIKit.logout().catch(() => undefined);
}
