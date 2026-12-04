# Kadhaipoma

Family-led matrimony app: the bride/groom or their family sign up, chat with a bot to build the profile, get a
generated horoscope, and meet families from their circle at weddings they're already invited to.

- Product idea: [docs/PRODUCT_IDEA.md](docs/PRODUCT_IDEA.md)
- Build plan, schema and phases: [PLAN.md](PLAN.md)
- Rules for working on the code: [CLAUDE.md](CLAUDE.md)

Stack: Expo SDK 58 · React Native · TypeScript · Expo Router (`app/`) · Supabase (from Phase 5).

## Run it

```bash
npm install
npx expo start          # scan the QR code with Expo Go on your phone
npx expo start --web    # quick browser preview (maps and native pickers use web fallbacks)
npx tsc --noEmit        # type-check
```

Add packages with `npx expo install <package>`, never `npm install <package>`.

## Mock mode

Until Supabase is connected (Phase 5) everything runs on an in-memory database in `services/mocks/db.ts`. It
resets on every reload.

- Sign in with any 10-digit mobile number or email; the code is always **123456**.
- Demo accounts (listed on the sign-in screen) skip onboarding:
  `meena@demo.app` (bride, own profile) · `lakshmi@demo.app` (Meena's mother) ·
  `karthik@demo.app` (groom, no family) · `ramesh@demo.app` (runs daughter Divya's profile).

## What to try

- **Matches** (home): the feed with filters, then **Kalyana Virunthu** (matches at your upcoming weddings).
- **☆ Shortlist / 💌 Send interest** on any match. Sending asks why you're interested and has a 20-a-week limit.
- **Weddings**: your weddings and "Scan another invitation" (try the sample invitation).
- **Profile → Edit details** and **Invite family or a well-wisher**. Sign out, then sign in with the invited
  number or email to see the short family join screen. Don't reload in between: mock data lives in memory.

## Layout

```
app/           routes: (auth) sign-in · (onboarding) bot, birth, horoscope, interests, join (invited family)
               (tabs) matches, shortlist, events (Weddings), common-room, profile
               scan · event/[id] · profile/[id] · interest/[profileId] · edit-profile · family/invite
components/    UI pieces
services/      all data access (mock now, Supabase later — same function signatures)
state/         session (who's signed in, acting-for profile, pending invite), shortlist + interests, weddings store
types/         domain types and zod schemas
constants/     theme
```
