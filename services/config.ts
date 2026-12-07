/**
 * Mock mode: services use the in-memory database in `services/mocks/` until Supabase is switched on.
 * Supabase mode needs EXPO_PUBLIC_SUPABASE_URL, EXPO_PUBLIC_SUPABASE_ANON_KEY and EXPO_PUBLIC_USE_SUPABASE=1, so the
 * keys can sit in `.env.local` while the demo data stays on.
 *
 * Third-party keys (astrology API, vision LLM, Google Maps, SMS) must live in Supabase secrets, never in the
 * app bundle — EXPO_PUBLIC_* values are visible to anyone.
 */
export const SUPABASE_URL = process.env.EXPO_PUBLIC_SUPABASE_URL ?? '';
export const SUPABASE_ANON_KEY = process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY ?? '';
export const USE_MOCKS = !(SUPABASE_URL && SUPABASE_ANON_KEY && process.env.EXPO_PUBLIC_USE_SUPABASE === '1');

/**
 * Legacy base URL used by the v0 invitation/attendee services. Phase 4–5 replace these calls with Supabase
 * Edge Functions; until then they always run on mocks.
 */
export const API_URL = '';

export const delay = (ms: number) => (USE_MOCKS ? new Promise((r) => setTimeout(r, ms)) : Promise.resolve());
