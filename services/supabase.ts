import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import * as SecureStore from 'expo-secure-store';
import { Platform } from 'react-native';
import { SUPABASE_ANON_KEY, SUPABASE_URL, USE_MOCKS } from './config';

/**
 * The Supabase client (Supabase mode only). Only services/ import it; screens never do (CLAUDE.md).
 *
 * The session is kept in the phone's secure storage (Keychain / Keystore). A session is bigger than one
 * SecureStore entry (~2 KB), so it is split into chunks.
 */
const CHUNK = 1800;

const secureStorage = {
  async getItem(key: string): Promise<string | null> {
    const count = await SecureStore.getItemAsync(`${key}.n`);
    if (!count) return null;
    const parts = await Promise.all(
      Array.from({ length: Number(count) }, (_, i) => SecureStore.getItemAsync(`${key}.${i}`)),
    );
    return parts.some((p) => p == null) ? null : parts.join('');
  },
  async setItem(key: string, value: string): Promise<void> {
    await secureStorage.removeItem(key);
    const parts = value.match(new RegExp(`[\\s\\S]{1,${CHUNK}}`, 'g')) ?? [];
    await Promise.all(parts.map((p, i) => SecureStore.setItemAsync(`${key}.${i}`, p)));
    await SecureStore.setItemAsync(`${key}.n`, String(parts.length));
  },
  async removeItem(key: string): Promise<void> {
    const count = Number((await SecureStore.getItemAsync(`${key}.n`)) ?? 0);
    await Promise.all(Array.from({ length: count }, (_, i) => SecureStore.deleteItemAsync(`${key}.${i}`)));
    await SecureStore.deleteItemAsync(`${key}.n`);
  },
};

let client: SupabaseClient | null = null;

export function supabase(): SupabaseClient {
  if (USE_MOCKS) throw new Error('Supabase is switched off (demo data mode).');
  if (!client) {
    client = createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
      auth: {
        storage: Platform.OS === 'web' ? undefined : secureStorage,
        autoRefreshToken: true,
        persistSession: true,
        detectSessionInUrl: false,
      },
    });
  }
  return client;
}

/** Calls an RPC and throws its message (the server's wording is written for families) on failure. */
export async function rpc<T>(fn: string, args?: Record<string, unknown>): Promise<T> {
  const { data, error } = await supabase().rpc(fn, args);
  if (error) throw new Error(cleanError(error.message));
  return data as T;
}

/** Throws a readable error for a failed query. */
export function check<T>(res: { data: T; error: { message: string } | null }): T {
  if (res.error) throw new Error(cleanError(res.error.message));
  return res.data;
}

function cleanError(message: string): string {
  if (/row-level security|permission denied/i.test(message)) return 'You don’t have access to this.';
  if (/Failed to fetch|Network request failed/i.test(message)) return 'No internet connection. Please try again.';
  return message;
}

/** The signed-in user's id, or an error asking them to sign in again. */
export async function currentUserId(): Promise<string> {
  const { data } = await supabase().auth.getSession();
  const id = data.session?.user.id;
  if (!id) throw new Error('Please sign in again.');
  return id;
}
