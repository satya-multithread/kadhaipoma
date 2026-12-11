import type { ChatSummary } from './conversations';

/**
 * Inbox → Active chats on CometChat (founder, 2026-12-11), shared by phones (services/chatInbox.ts) and the web
 * (services/chatInbox.web.ts). Only the shapes used here are named, so both SDKs fit.
 */

interface CcUser {
  getUid(): string;
  getName(): string;
  getMetadata(): object | undefined;
}

interface CcMessage {
  getId(): number | string;
  getSender(): CcUser | undefined;
  getSentAt(): number;
  getMetadata(): object | undefined;
  getType(): string;
}

interface CcGroup {
  getGuid(): string;
}

export interface CcConversation {
  getConversationType(): string;
  getConversationWith(): unknown;
  getLastMessage(): unknown;
  getUnreadMessageCount(): number;
}

interface Meta {
  fromProfileId?: string;
  authorLabel?: string;
  profileId?: string;
  role?: string;
}

function textOf(m: CcMessage): string {
  const text = (m as Partial<{ getText(): string }>).getText?.();
  if (typeof text === 'string' && text) return text;
  // Photos, files and the like: a short word instead of nothing.
  return m.getType() === 'image' ? 'Photo' : m.getType() === 'file' ? 'File' : 'Message';
}

/** "Lakshmi (Karthik’s mother)" → "Lakshmi": chat-open puts the place in the family in brackets. */
function plainName(name: string): string {
  return name.replace(/\s*\(.*\)\s*$/, '').trim() || name;
}

/** Family groups (fam_<smaller id>_<larger id>) this profile is in, keyed by the other profile. */
export function toSummaries(myProfileId: string, conversations: CcConversation[]): Record<string, ChatSummary> {
  const out: Record<string, ChatSummary> = {};
  const me = myProfileId.toLowerCase();
  for (const c of conversations) {
    if (c.getConversationType() !== 'group') continue;
    const guid = (c.getConversationWith() as CcGroup).getGuid().toLowerCase();
    if (!guid.startsWith('fam_')) continue;
    const ids = guid.slice(4).split('_');
    if (ids.length !== 2 || !ids.includes(me)) continue;
    const other = ids[0] === me ? ids[1] : ids[0];
    const last = c.getLastMessage() as CcMessage | undefined;
    if (!last) continue;
    const meta = (last.getMetadata() ?? {}) as Meta;
    const sender = last.getSender();
    const who = (sender?.getMetadata() ?? {}) as Meta;
    const fromProfileId = meta.fromProfileId ?? who.profileId ?? '';
    const roleRaw = meta.authorLabel ?? who.role ?? 'Family';
    out[other] = {
      otherProfileId: other,
      last: {
        id: String(last.getId()),
        pairKey: [ids[0], ids[1]].join('|'),
        fromProfileId,
        authorUserId: sender?.getUid() ?? null,
        authorName: sender ? plainName(sender.getName()) : '',
        authorLabel: roleRaw.charAt(0).toUpperCase() + roleRaw.slice(1),
        text: textOf(last),
        createdAt: new Date(last.getSentAt() * 1000).toISOString(),
      },
      count: c.getUnreadMessageCount(),
    };
  }
  return out;
}
