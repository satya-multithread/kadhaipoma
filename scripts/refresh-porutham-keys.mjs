#!/usr/bin/env node
/**
 * Re-creates every profile's stored porutham key (and its own chart positions) with the current horoscope engine.
 * Run once after an engine upgrade, so all matches use the new engine's data. The engine's /profiles/key and
 * /profiles/chart store nothing and are free.
 *
 * Needs, in the environment (never in the app or in git):
 *   SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY   the project and its service-role key
 *   HOROSCOPE_ENGINE_URL, HOROSCOPE_ENGINE_KEY the engine (Cloud Run) and its API key
 *
 *   node scripts/refresh-porutham-keys.mjs            # shows what would change
 *   node scripts/refresh-porutham-keys.mjs --write    # saves the new keys
 *
 * Prints only profile ids and counts; never birth details or keys.
 */
const need = (k) => {
  const v = process.env[k];
  if (!v) throw new Error(`${k} is not set`);
  return v.replace(/\/$/, '');
};
const SB = need('SUPABASE_URL');
const SB_KEY = need('SUPABASE_SERVICE_ROLE_KEY');
const ENGINE = need('HOROSCOPE_ENGINE_URL');
const ENGINE_KEY = need('HOROSCOPE_ENGINE_KEY');
const WRITE = process.argv.includes('--write');

const sbHeaders = { apikey: SB_KEY, Authorization: `Bearer ${SB_KEY}`, 'Content-Type': 'application/json' };

async function sb(path, init = {}) {
  const res = await fetch(`${SB}/rest/v1/${path}`, { ...init, headers: { ...sbHeaders, ...(init.headers ?? {}) } });
  if (!res.ok) throw new Error(`Supabase ${res.status}: ${(await res.text()).slice(0, 200)}`);
  return res.status === 204 ? null : res.json();
}

async function engine(path, body) {
  const res = await fetch(`${ENGINE}${path}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'X-API-Key': ENGINE_KEY },
    body: JSON.stringify(body),
  });
  if (!res.ok) throw new Error(`engine ${path} ${res.status}`);
  return res.json();
}

/** Key order doesn't matter (Postgres jsonb reorders keys). */
const canon = (o) => JSON.stringify(o, Object.keys(o).sort());

const health = await (await fetch(`${ENGINE}/health`)).json();
console.log(`Engine ${health.version} at ${ENGINE}${WRITE ? '' : ' (dry run: add --write to save)'}`);

const births = new Map(
  (await sb('birth_details?select=profile_id,birth_date,birth_time,birth_latitude,birth_longitude,birth_timezone')).map((b) => [
    b.profile_id,
    b,
  ]),
);
const rows = (await sb('horoscopes?select=profile_id,porutham_key')).filter((r) => births.has(r.profile_id));
let changed = 0;
let same = 0;
let failed = 0;
for (const r of rows) {
  const b = births.get(r.profile_id);
  const person = {
    plan: 'free',
    language: 'en',
    dob: b.birth_date,
    tob: String(b.birth_time).slice(0, 5),
    lat: b.birth_latitude,
    lon: b.birth_longitude,
    timezone: b.birth_timezone,
  };
  try {
    const [{ porutham_key: key }, { chart }] = await Promise.all([engine('/profiles/key', person), engine('/profiles/chart', person)]);
    const old = r.porutham_key ?? {};
    const moved = ['nak', 'rasi', 'pada', 'lagna'].filter((k) => old[k] !== undefined && old[k] !== key[k]);
    if (moved.length) console.log(`  ${r.profile_id}: ${moved.join(', ')} changed`);
    if (canon(old) === canon(key)) same++;
    else changed++;
    if (WRITE) {
      await sb(`horoscopes?profile_id=eq.${r.profile_id}`, {
        method: 'PATCH',
        headers: { Prefer: 'return=minimal' },
        body: JSON.stringify({ porutham_key: key, chart, generated_at: new Date().toISOString() }),
      });
    }
  } catch (e) {
    failed++;
    console.log(`  ${r.profile_id}: failed (${e instanceof Error ? e.message : e})`);
  }
}
console.log(`${rows.length} profiles: ${changed} keys differ, ${same} identical, ${failed} failed${WRITE ? '; saved' : ''}.`);
