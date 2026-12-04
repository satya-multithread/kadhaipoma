import type { Session, SignInMethod } from '@/types/domain';
import { delay } from './config';
import { MOCK_OTP, db, newId } from './mocks/db';

/** Normalises what the user typed into the identifier we store: "+91XXXXXXXXXX" or a lower-case email. */
export function toIdentifier(method: SignInMethod, value: string) {
  return method === 'phone' ? `+91${value.replace(/\D/g, '').slice(-10)}` : value.trim().toLowerCase();
}

/**
 * Sends a one-time code.
 * Mock: no message is sent; the code is always 123456.
 * Phase 5: supabase.auth.signInWithOtp({ email }) or ({ phone }) — email first, SMS once a provider is set up.
 */
export async function requestOtp(method: SignInMethod, value: string): Promise<void> {
  toIdentifier(method, value);
  await delay(600);
}

/**
 * Checks the code and returns a session. New identifiers get a fresh user id (no account yet,
 * so the gate sends them to onboarding).
 * Phase 5: supabase.auth.verifyOtp({ email | phone, token, type }).
 */
export async function verifyOtp(method: SignInMethod, value: string, code: string): Promise<Session> {
  await delay(500);
  if (code !== MOCK_OTP) throw new Error('That code isn’t right. Please check and try again.');
  const identifier = toIdentifier(method, value);
  let userId = db.identities.get(identifier);
  if (!userId) {
    userId = newId('u');
    db.identities.set(identifier, userId);
  }
  return { userId, identifier };
}

/** Phase 5: supabase.auth.signOut(). */
export async function signOut(): Promise<void> {
  await delay(100);
}
