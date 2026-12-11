import { type CcConversation, toSummaries } from './chatSummary';
import type { ChatSummary } from './conversations';

/**
 * Web: Inbox → Active chats from CometChat's family groups. The chat modules load only here and when a conversation
 * opens, so the first page stays light. {} when chat can't start, so invites still show.
 */
export async function chatSummaries(userId: string, myProfileId: string): Promise<Record<string, ChatSummary>> {
  try {
    const [{ startChat }, { CometChat }] = await Promise.all([
      import('./cometchatWeb'),
      import('@cometchat/chat-sdk-javascript'),
    ]);
    await startChat(userId);
    const req = new CometChat.ConversationsRequestBuilder().setLimit(50).setConversationType('group').build();
    const list = (await req.fetchNext()) as unknown as CcConversation[];
    return toSummaries(myProfileId, list);
  } catch {
    return {};
  }
}
