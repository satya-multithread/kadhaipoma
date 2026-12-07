import { USE_MOCKS, delay } from './config';
import * as sb from './sb/social';

/**
 * Account settings that aren't part of the profile. Mock: kept in memory. Phase 5: an `account_settings` row
 * (and a push token table for notifications).
 */
const notifyOff = new Set<string>();

/** "Invites and replies" notifications (bell + push in Phase 5). On by default. */
export async function getNotifyInvites(userId: string): Promise<boolean> {
  if (!USE_MOCKS) return sb.getNotifyInvites();
  await delay(50);
  return !notifyOff.has(userId);
}

export async function setNotifyInvites(userId: string, on: boolean): Promise<void> {
  if (!USE_MOCKS) return sb.setNotifyInvites(on);
  await delay(80);
  if (on) notifyOff.delete(userId);
  else notifyOff.add(userId);
}

/**
 * Help & support contacts. TODO(founder): fill in the real WhatsApp number and support email before launch.
 * Left empty on purpose: the Help screen says "coming soon" until they're set.
 */
export const SUPPORT_WHATSAPP = '';
export const SUPPORT_EMAIL = '';
