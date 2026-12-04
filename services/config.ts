/**
 * Mock mode: services use the in-memory database in `services/mocks/` until Supabase is wired up (Phase 5).
 * Once EXPO_PUBLIC_SUPABASE_URL and EXPO_PUBLIC_SUPABASE_ANON_KEY are set, services switch to Supabase.
 *
 * Third-party keys (astrology API, vision LLM, Google Maps, SMS) must live in Supabase secrets, never in the
 * app bundle — EXPO_PUBLIC_* values are visible to anyone.
 */
export const SUPABASE_URL = process.env.EXPO_PUBLIC_SUPABASE_URL ?? '';
export const USE_MOCKS = !SUPABASE_URL;

/**
 * Legacy base URL used by the v0 invitation/attendee services. Phase 4–5 replace these calls with Supabase
 * Edge Functions; until then they always run on mocks.
 */
export const API_URL = '';

export const delay = (ms: number) => new Promise((r) => setTimeout(r, ms));
