/**
 * Shared by the chat-token and chat-open Edge Functions: the caller's Supabase sign-in, and CometChat's REST API.
 *
 * The CometChat REST API key (COMETCHAT_REST_API_KEY, a Supabase secret) can create, rename and impersonate any chat
 * user, so it lives only here. The app gets the public App ID and region, and a per-user auth token from chat-token.
 * Users never create or join groups themselves: chat-open makes each family group and sets its members.
 */
import { createClient, type SupabaseClient } from 'npm:@supabase/supabase-js@2';

export type Json = Record<string, unknown>;

const APP_ID = Deno.env.get('COMETCHAT_APP_ID') ?? '';
const REGION = (Deno.env.get('COMETCHAT_REGION') ?? 'in').toLowerCase();
const REST_KEY = Deno.env.get('COMETCHAT_REST_API_KEY') ?? '';
const SUPABASE_URL = Deno.env.get('SUPABASE_URL') ?? '';
const ANON_KEY = Deno.env.get('SUPABASE_ANON_KEY') ?? '';
const SERVICE_KEY = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '';

export class HttpError extends Error {
  constructor(
    public status: number,
    message: string,
  ) {
    super(message);
  }
}

const cors = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

export const reply = (body: Json, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...cors, 'Content-Type': 'application/json' } });

export const uuid = (x: unknown): string => {
  const s = String(x ?? '');
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(s))
    throw new HttpError(400, 'Bad profile id');
  return s.toLowerCase();
};

export interface Caller {
  userId: string;
  /** Runs as the caller, so their RPCs and RLS apply. */
  user: SupabaseClient;
  /** Service role: only after the caller's checks have passed. */
  admin: SupabaseClient;
}

/** Serves POST requests from signed-in users; errors become `{ error }` with the right status. */
export function serve(name: string, handle: (caller: Caller, body: Json) => Promise<Json>) {
  Deno.serve(async (req) => {
    if (req.method === 'OPTIONS') return new Response('ok', { headers: cors });
    if (req.method !== 'POST') return reply({ error: 'Not found' }, 404);
    try {
      if (!APP_ID || !REST_KEY) throw new HttpError(500, 'Chat isn’t set up yet.');
      const auth = req.headers.get('Authorization') ?? '';
      if (!auth.startsWith('Bearer ')) throw new HttpError(401, 'Please sign in.');
      const user = createClient(SUPABASE_URL, ANON_KEY, {
        global: { headers: { Authorization: auth } },
        auth: { persistSession: false },
      });
      const { data: who, error: whoErr } = await user.auth.getUser(auth.slice(7));
      if (whoErr || !who.user) throw new HttpError(401, 'Please sign in.');
      const admin = createClient(SUPABASE_URL, SERVICE_KEY, { auth: { persistSession: false } });
      let body: Json = {};
      try {
        body = (await req.json()) as Json;
      } catch {
        // empty body is fine for chat-token
      }
      return reply(await handle({ userId: who.user.id.toLowerCase(), user, admin }, body));
    } catch (e) {
      if (e instanceof HttpError) return reply({ error: e.message }, e.status);
      console.error(`[${name}]`, e);
      return reply({ error: 'Chat isn’t available right now. Please try again.' }, 500);
    }
  });
}

// ───────────── CometChat REST ─────────────

interface CcResult {
  status: number;
  data: Json;
  code: string;
}

export async function cc(method: string, path: string, body?: Json): Promise<CcResult> {
  const res = await fetch(`https://${APP_ID}.api-${REGION}.cometchat.io/v3${path}`, {
    method,
    headers: { appId: APP_ID, apiKey: REST_KEY, accept: 'application/json', 'content-type': 'application/json' },
    body: body ? JSON.stringify(body) : undefined,
  });
  let json: Json = {};
  try {
    json = (await res.json()) as Json;
  } catch {
    // no body
  }
  const err = (json.error ?? {}) as { code?: string; message?: string };
  return { status: res.status, data: (json.data ?? {}) as Json, code: err.code ?? '' };
}

function fail(what: string, r: CcResult): never {
  console.error(`[cometchat] ${what} -> ${r.status} ${r.code}`);
  throw new HttpError(502, 'Chat isn’t available right now. Please try again.');
}

/** Creates the chat user, or renames them when `name` is given and they already exist. */
export async function upsertUser(uid: string, name: string, rename: boolean, metadata?: Json): Promise<void> {
  const created = await cc('POST', '/users', { uid, name, ...(metadata ? { metadata } : {}) });
  if (created.status < 300) return;
  if (created.code !== 'ERR_UID_ALREADY_EXISTS') fail('create user', created);
  if (!rename) return;
  const updated = await cc('PUT', `/users/${uid}`, { name, ...(metadata ? { metadata } : {}) });
  if (updated.status >= 300) fail('update user', updated);
}

export async function authToken(uid: string): Promise<string> {
  const r = await cc('POST', `/users/${uid}/auth_tokens`, {});
  const token = r.data.authToken;
  if (r.status >= 300 || typeof token !== 'string') fail('auth token', r);
  return token;
}

export const firstName = (full: unknown) =>
  String(full ?? '')
    .trim()
    .split(/\s+/)[0] || 'Family';
