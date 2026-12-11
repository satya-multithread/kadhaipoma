import { CometChat } from '@cometchat/chat-sdk-react-native';
import { startChat } from './chat';
import { type CcConversation, toSummaries } from './chatSummary';
import type { ChatSummary } from './conversations';

/** Phones: Inbox → Active chats from CometChat's family groups. {} when chat can't start, so invites still show. */
export async function chatSummaries(userId: string, myProfileId: string): Promise<Record<string, ChatSummary>> {
  try {
    await startChat(userId);
    const req = new CometChat.ConversationsRequestBuilder().setLimit(50).setConversationType('group').build();
    const list = (await req.fetchNext()) as unknown as CcConversation[];
    return toSummaries(myProfileId, list);
  } catch {
    return {};
  }
}
