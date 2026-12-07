# Supabase (real database, sign-in and photos)

Project: **kadhaipoma**, region South Asia (Mumbai), ref `cnoohgriwepdvmdsbtyl`.

## Switch

`.env.local` (gitignored) holds the public URL and publishable key. The app uses Supabase only when
`EXPO_PUBLIC_USE_SUPABASE=1`; with `0` (or unset) it runs on the in-memory demo data exactly as before.

```
EXPO_PUBLIC_SUPABASE_URL=https://cnoohgriwepdvmdsbtyl.supabase.co
EXPO_PUBLIC_SUPABASE_ANON_KEY=sb_publishable_…
EXPO_PUBLIC_USE_SUPABASE=1
```

Restart Expo with `--clear` after changing it.

## What is where

| Piece | Where |
|---|---|
| Tables, privacy rules (RLS), server actions (RPCs), photo storage, daily job | `supabase/migrations/*.sql` |
| Sign-in email (6-digit code, English + Tamil) and auth settings | `supabase/config.jsonc`, `supabase/templates/code.html` |
| Privacy checks (who may NOT see or do what) | `supabase/tests/privacy.sql` |
| App side | `services/supabase.ts` (client, session in the phone's secure storage), `services/sb/*.ts` |

Every service keeps its signature: `services/<name>.ts` calls `services/sb/<…>.ts` when Supabase is on, and the
mock code otherwise. Screens don't change.

Profiles are never read straight from the table. The app gets its own profiles from `my_profiles()`, the feed from
`discover_profiles()` and one card from `get_match()`. Those never return partner preferences, the exact date of
birth, income, contacts, birth details, porutham keys or verification details of another family.

## Apply changes (from the Mac)

```bash
npx supabase@latest login                                  # once; opens the browser
npx supabase@latest link --project-ref cnoohgriwepdvmdsbtyl
npx supabase@latest db push                                # new migrations
npx supabase@latest config push                            # auth settings + email template
```

Database changes go in a new migration file, never as edits in the dashboard (CLAUDE.md).

## Privacy checks

Against a local or test database (they run in a transaction and roll back):

```bash
psql "$DB_URL" -v ON_ERROR_STOP=1 -f supabase/tests/privacy.sql
```

Each line prints `ok: …`; the script stops at the first failure.

## Still to do before testers (see the go-live plan)

- **Sign-in emails:** Supabase's built-in mailer sends only a few emails an hour. Connect Resend (custom SMTP in
  `config.jsonc`, key in `env(RESEND_API_KEY)`) before inviting testers.
- **Horoscope engine in the cloud:** until then, horoscopes, porutham scores, other families' charts and porutham
  reports need the engine on the Mac. Porutham scores are left out of the feed with real accounts.
- **Weddings (Phase 4)** still run on demo data; with real accounts the section is empty.
- **Phone OTP:** after the SMS provider and DLT registration are approved.
