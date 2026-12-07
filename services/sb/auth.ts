import type { Session, SignInMethod } from '@/types/domain';
import { supabase } from '../supabase';

/**
 * Real sign-in with a one-time code. Email during pre-alpha (founder, 2026-12-07); phone OTP is switched on once
 * the SMS provider and DLT registration are approved.
 */
export async function requestOtp(method: SignInMethod, identifier: string): Promise<void> {
  const { error } =
    method === 'email'
      ? await supabase().auth.signInWithOtp({ email: identifier, options: { shouldCreateUser: true } })
      : await supabase().auth.signInWithOtp({ phone: identifier });
  if (error) {
    if (method === 'phone') throw new Error('Sign-in by phone isn’t ready yet. Please use your email for now.');
    if (/rate limit|security purposes/i.test(error.message)) {
      throw new Error('Please wait a minute before asking for another code.');
    }
    throw new Error(error.message);
  }
}

export async function verifyOtp(method: SignInMethod, identifier: string, code: string): Promise<Session> {
  const { data, error } =
    method === 'email'
      ? await supabase().auth.verifyOtp({ email: identifier, token: code, type: 'email' })
      : await supabase().auth.verifyOtp({ phone: identifier, token: code, type: 'sms' });
  if (error || !data.user) throw new Error('That code isn’t right or has expired. Please check and try again.');
  return { userId: data.user.id, identifier };
}

export async function signOut(): Promise<void> {
  await supabase().auth.signOut();
}

/** The session saved on this phone, if the user signed in before. */
export async function restoreSession(): Promise<Session | null> {
  const { data } = await supabase().auth.getSession();
  const user = data.session?.user;
  if (!user) return null;
  return { userId: user.id, identifier: user.email ?? (user.phone ? `+${user.phone.replace(/^\+/, '')}` : '') };
}

/** Calls back when Supabase signs the user out (expired session, account deleted elsewhere). */
export function onSignedOut(cb: () => void): () => void {
  const { data } = supabase().auth.onAuthStateChange((event) => {
    if (event === 'SIGNED_OUT') cb();
  });
  return () => data.subscription.unsubscribe();
}
