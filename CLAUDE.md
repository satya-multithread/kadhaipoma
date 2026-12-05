# Kadhaipoma — rules for Claude

Family-led matrimony / serious-dating app: a standard matrimony platform, run by the bride/groom and/or their
family, plus one unique feature — scanning wedding invitations to meet singles and their families attending the
same wedding. Expo (SDK 58), Expo Router, TypeScript, Supabase.
Read `PLAN.md` (build plan, schema, phases) and `docs/PRODUCT_IDEA.md` (founder's product idea) before feature work.
`AGENTS.md` (Expo's generic guidance) also applies, except where this file says otherwise.

## Package management
- ALWAYS install with `npx expo install <package>` — never `npm install <pkg>`, `yarn add` or `pnpm add`.
  This keeps native dependencies matched to the Expo SDK. (Plain `npm install` with no package name, to restore
  `node_modules` from the lockfile, is fine.)
- After adding a package with native code, Expo Go may not be enough: note that a development build is needed.

## Navigation
- Expo Router, file-based routes in **`app/` at the project root** (this overrides AGENTS.md's `src/app`).
- Never keep a `src/app/` folder alongside `app/`: Expo Router uses `src/app` first if it exists.
- Clear route groups: `(auth)` for signed-out screens, `(onboarding)` for role choice (via the bot), birth
  details, biodata and optional family linking, `(tabs)` for the signed-in app. The root `app/_layout.tsx` is the
  only place that decides which group a user may see (session + role + onboarding state).
- Only route files go in `app/`. Components, hooks, services and types live outside it.

## Roles & access rules
- Two roles: **`candidate`** (the bride/groom) and **`family_guardian`** (parent, sibling or relative).
  Every user flow must respect them.
- **Linking is optional.** A guardian can run a profile without the candidate ever joining, and a candidate can use
  the app without any family. Never make a flow depend on both being present.
- **Who decides** (`can_decide_for`): if the candidate is on the app, only the candidate sends interests and
  accepts/declines — guardians browse, shortlist and recommend with a private note. If the candidate isn't on
  the app, the linked guardians decide.
- Chats per accepted match: a **family group chat** (both sides' candidates + linked guardians) and a private
  **one-to-one chat** between bride and groom when both are on the app.
- The invitation-scan → event feature is the product's differentiator. Treat it as core, not an add-on. Guardians
  can scan invitations and add events for the profile they manage.
- **Events in v1 are real, in-person weddings only** (anyone's: family, friend, colleague…). Printed or digital
  invitations are both fine; online-only events are refused. Don't add other event types until the user asks
  (they plan to, from launch feedback).
- **Religion & caste preference:** each profile says whether matches must share its religion (`same`/`any`) and,
  when a caste is given, caste (`same`, `any` = caste no bar, or `chosen` castes). The feed applies it **both ways**
  (`accepts()` in `services/discovery.ts`; the feed RPC/RLS must do the same in Supabase). Sub-caste is optional.
- Never remove a core piece (family roles, events) because of a passing remark — ask the user first.
- Access rules live in one place on the client (`services/permissions.ts`) and are **enforced by Supabase Row
  Level Security** on the server. The UI hiding a button is never the security boundary.
- Privacy defaults are on:
  - photos stay blurred and contact details stay hidden until an interest is accepted;
  - at an event, a user is visible only to other attendees of that same event, and only after turning
    visibility on for that event (default off);
  - invitation images are never shown to other users.
- **Profile fields:** only ask what a family would openly discuss. Don't add questions people would answer
  falsely in front of their parents (e.g. smoking, drinking). Keep onboarding to the essentials in PLAN.md §1b.
- **Home is the matches feed**, like a standard matrimony app, with filters up front; the wedding feature shows
  as the **Kalyana Virunthu** section (founder's name; keep it). Tabs: Matches · Shortlist · Weddings · Common
  room · Profile.
- **Sending an interest is never one tap:** the sender must give a reason and a line in their own words (both
  shown to the other side; the line is required, 25–200 characters) and confirm,
  and a profile may send at most **20 interests per 7 days**. Enforce both in the service/RPC, not just the UI.
  Shortlisting stays one tap.
- **Invited family/well-wishers** join with only name, relationship and a short paragraph about the bride/groom
  (`services/family.ts`). Don't make them go through the candidate onboarding.
- **Photos are optional** for a profile, but the **sender** of an interest from an event must have one (so the
  other family can recognise them at the venue). Accepting never needs a photo. Enforce it in the RPC, not just
  the UI.

## Design
- **Read `docs/DESIGN.md` before changing any screen** and follow it: tokens from `constants/theme.ts`, shared
  pieces from `components/ui.tsx` (Button, Card, Pill, ScreenHeader, SectionHeader, EmptyState), Cormorant Garamond for names
  and titles, Ionicons for UI icons (no emoji as icons), one primary action per screen.
- **Keyboard:** every screen with a text field scrolls with `components/FormScroll.tsx` (react-native-keyboard-controller),
  so the field being typed into always sits just above the keyboard. Chat-style screens use the library's
  `KeyboardAvoidingView` and scroll to the latest message when the keyboard opens. Never use a plain `ScrollView`
  for a form. Pass the form's main button as FormScroll's `footer` so it stays above the keyboard. Dates and times
  use `components/DateTimeField.tsx`: the phone's own picker (Android calendar/clock; iOS wheel in a sheet with
  Cancel/Done), read back in words. Never free-typed digits. Places of birth use `components/PlaceField.tsx`, which
  resolves to a real town with latitude, longitude and time zone (horoscopes depend on them).
- **UI UX Pro Max skill** (`.claude/skills/ui-ux-pro-max`, third-party, offline): use it for UX rules (accessibility,
  touch targets, forms, navigation) and its pre-delivery checklist (`references/pro-rules.md`). Search it with
  `python3 .claude/skills/ui-ux-pro-max/scripts/search.py "<query>" --stack react-native` (or `--domain ux`) from the
  project root. Where its style or colour suggestions differ from `docs/DESIGN.md`, DESIGN.md wins. Don't run its
  `--persist` option; the design system lives in DESIGN.md.
- Wherever a rasi or nakshatra name appears, show its icon with `components/AstroIcon.tsx` (`docs/ASTRO_SYMBOLS.md`).
- Tab screens use `components/TabScreen.tsx` (wine header band, ivory content); stack headers use `wineHeader`
  from `constants/navigation.ts`.

## Code style
- Functional React components only. Strict TypeScript: explicit `interface`s for props and data, no `any`.
- Folders: UI components in `components/`, all Supabase queries in `services/` (screens never call `supabase`
  directly), shared types in `types/`.
- Each service exposes the same function signatures in mock mode and Supabase mode, so screens don't change when
  the backend is wired up.
- Secrets: only `EXPO_PUBLIC_SUPABASE_URL` and `EXPO_PUBLIC_SUPABASE_ANON_KEY` may go in the app. Never put the
  service-role key or any third-party API key (SMS, astrology, OCR/LLM, Maps server key) in the client.
- Database changes go in `supabase/migrations/*.sql`, never as ad-hoc edits in the dashboard.

## Reminders to raise (don't wait to be asked)
- **SMS login:** development uses email OTP. When starting PLAN.md Phase 5, remind the user to pick an SMS
  provider and start its registration (e.g. DLT in India). When Phase 5 is done, and before any real families are
  invited to test, prompt them to switch phone OTP on as the default sign-in.

## Verification
- ALWAYS run `npx tsc --noEmit` after creating or modifying files, and fix every error before saying the work is done.
- Also run `npx expo lint` when it's set up, and walk through the changed flow in the app when UI changes.
