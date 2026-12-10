# Horoscope engine (local testing)

The South Indian horoscope engine (v5.1.1, a locked Python file) calculates the horoscope, the porutham score and
the PDF reports. The app never calls it directly: it calls the **gateway** in `app/api/horoscope/[action]+api.ts`,
which runs inside the Expo dev server, holds the engine's API key and forwards the request. A phone on Expo Go
reaches the gateway through the same address it loads the app from, so LAN and tunnel mode both work.

```
phone (Expo Go) ──> Expo dev server /api/horoscope/*  ──(X-API-Key)──> engine on the Mac, port 8000
```

Testers' builds (Supabase mode) use the Supabase Edge Function `horoscope` instead, which calls the same engine on
Google Cloud Run (`horoscope-engine`, asia-south1). Updating the engine means updating both copies (see below).

## Engine v5.1.1 (2026-12-10)

- English 1-page birth chart in the same Kadhaipoma design as the Tamil one. Every engine call now sends the
  family's language (`language: "ta" | "en"`; `setEngineLanguage` in `services/horoscope.ts`, kept in step by
  `LanguageProvider`), so nothing relies on the engine's default.
- `/profiles/chart` rows may carry `combust: true` (drawn with a small grey (அ) / (C)) and Maandi has `minor: true`
  (smaller, light grey `colors.chartMinor`). `components/BirthChart.tsx` draws both.
- The PDFs show the calendar weekday, with the Tamil day in brackets for births before sunrise. The engine's API
  does not return the panchang, so the app keeps showing the calendar day from the date picker.
- Scores, the score table and the porutham key format are unchanged. Old PDFs rebuild on their next request.
- Rollback: `~/kadhaipoma-engine/south_indian_horoscope_engine_OLD.py` is v5.0 (also in `old/`); on Cloud Run, send
  traffic back to the previous revision.

## Engine v5.0 (2026-12-09)

- Needs Python 3.12 (the local `.venv` is built with Homebrew's `python3.12`; the Cloud Run image is `python:3.12-slim`).
- No dosham any more: Chevvai, Rahu-Ketu, Kala Sarpa, papasamyam and dasa sandhi are neither returned nor printed.
  The app no longer shows a dosham row; `Horoscope.doshas` stays in the type and table but is always empty.
- Maandi uses the classical rule, so its navamsa can differ from v4. Charts are worked out on tap for other
  profiles; a profile's own chart refreshes when its birth details are saved again.
- Porutham keys from v4 still work and scores are unchanged.
- Optional `ayanamsa`: `lahiri` (default, Thirukanitham) or `kp`. The app uses the default.

### Updating the engine

1. Copy the new engine file into `~/kadhaipoma-engine/` (keep the old one in `old/`). Keep our Cloud Run
   `Dockerfile` and `.gcloudignore`; the vendor's own Dockerfile is kept in `old/` for reference.
2. Restart locally: `~/kadhaipoma-engine/start.sh`, then `curl localhost:8000/health`.
3. Redeploy Cloud Run from `~/kadhaipoma-engine`:
   `gcloud run deploy horoscope-engine --source . --region asia-south1 --allow-unauthenticated --memory 1Gi --cpu 1 --min-instances 0 --max-instances 1 --timeout 120 --set-secrets "KP_ENGINE_PASSWORD=engine-password:latest,/secrets/config/engine_config.json=engine-config:latest"`.
   The password and config stay in Secret Manager; nothing secret is in the image.

## What is where

| Piece | Where | In git? |
|---|---|---|
| Engine, its password, its API key, config and PDFs | `~/kadhaipoma-engine/` (outside the repo) | no |
| Key and switch for the app | `.env.local` (`HOROSCOPE_ENGINE_KEY`, `EXPO_PUBLIC_USE_HOROSCOPE_ENGINE=1`) | no (gitignored) |
| Gateway | `app/api/horoscope/[action]+api.ts` | yes |
| App calls | `services/horoscope.ts`, `services/reports.ts`, `services/payments.ts` (test stub) | yes |

The engine password and API key must never be committed or put in an `EXPO_PUBLIC_*` variable.

## Run it

1. Start the engine (leave the window open):
   ```bash
   ~/kadhaipoma-engine/start.sh
   ```
2. Restart Expo so it reads `.env.local`: stop it with Ctrl+C, then
   ```bash
   npx expo start --tunnel --clear
   ```
3. Scan the QR code with Expo Go.

With `EXPO_PUBLIC_USE_HOROSCOPE_ENGINE` unset the app goes back to demo values.

## What uses the engine

| Where in the app | Engine product | Plan |
|---|---|---|
| Onboarding, birth details: horoscope summary, porutham key, free birth chart PDF in the app's language | `birth_chart` (falls back to `/profiles/key` if the PDF fails) | free |
| Match cards and a profile: porutham x/10 (whole feed in one call) | `porutham_score` | free |
| A match's profile: "Download detailed porutham report" (asks Tamil/English, then test payment) | `porutham_report` | porutham |
| Your Profile tab: "Detailed horoscope report" (asks Tamil/English, then test payment) | `full_report` | premium |

Your Profile tab also draws the **rasi and navamsa charts** natively (`components/BirthChart.tsx`) from
`Horoscope.chart`, a list of about 11 positions (~300 bytes) kept with the profile. No image or PDF is stored for
it. The engine returns them with the birth chart at sign-up (v4.1+).

On another family's profile, **View chart** asks the gateway (`POST /api/horoscope/chart`) for the positions when
tapped, shows them, and keeps nothing; birth date and time are never sent to the screen. The engine's `/profiles/chart` (v4.1+) stores nothing.

Paid reports are saved with the profile that bought them (`db.savedReports` in mock mode; a `saved_reports`
table in Phase 5) and listed under the button, so the family can open them again without paying twice.

The engine never says a match is good or bad; the app shows only the score and the reports.

## PDFs need pango

The PDFs are drawn with WeasyPrint, which needs the pango library (installed on this Mac 2026-12-06 with
Homebrew). On a new machine, install Homebrew (https://brew.sh), then:

```bash
brew install pango
```

and restart the engine. `start.sh` already points WeasyPrint at Homebrew's libraries.

## Notes for later (Phase 5)

- Move the gateway to a Supabase Edge Function. It reads birth details itself under RLS, so the app sends only
  profile ids, and stores each profile's `porutham_key` in the profiles table.
- The file route serves any report whose id and name it is given. In production it must check that the signed-in
  user may see that report, or use short-lived signed links.
- Payments: replace `services/payments.ts` with a real provider and verify payment on the server before asking
  the engine for a report. The engine also refuses paid reports on the free plan.
- Have an astrologer review the porutham rules (`tamil-standard-1`) before launch, as the engine's README says.
- Demo profiles' birth details were chosen so the engine gives the rasi and nakshatra the mock data shows.
