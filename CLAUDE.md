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
- **More than one child:** a parent adds another son or daughter from one quiet row in Settings → Account
  (`canAddChildProfile`); the "Acting for ▾" switcher shows only once there are two profiles. Don't promote it elsewhere.
- **Feature flags** live in `constants/features.ts`. Invite-by-code is built but off (`familyInviteCode`) until the
  founder asks for it.
- **Who decides** (`can_decide_for`): if the candidate is on the app, only the candidate sends interests and
  accepts/declines — guardians browse, shortlist and recommend with a private note. If the candidate isn't on
  the app, the linked guardians decide.
  Where a parent can't send, cards and profiles show **"Suggest to {name}"** (adds to Favourites with "Suggested by
  Amma/Appa") and the line "Only {name} sends invites" (`suggestTarget` in `services/permissions.ts`).
- Chats per accepted match: a **family group chat** (both sides' candidates + linked guardians) and a private
  **one-to-one chat** between bride and groom when both are on the app.
- The invitation-scan → event feature is the product's differentiator. Treat it as core, not an add-on. Guardians
  can scan invitations and add events for the profile they manage.
- **Events in v1 are real, in-person weddings only** (anyone's: family, friend, colleague…). Printed or digital
  invitations are both fine; online-only events are refused. Don't add other event types until the user asks
  (they plan to, from launch feedback).
- **Astrology is a family's belief, optional per profile (`usesAstrology` = "We follow astrology").** Every astrology UI must check it (`usesAstrology()` in
  `services/permissions.ts`): porutham, rasi/star, charts, reports, horoscope filters and hints. When it's off for
  the viewer, none of these show and the engine isn't called. When it's off for another profile, nobody sees that
  profile's rasi, star or chart (its card says "Horoscope not a priority"; never word it as hiding or not sharing). Turning it off never deletes birth details.
- **Settings** (`app/settings/`) holds the profile's matching switches (we follow astrology, caste no bar, pause), language,
  notifications, purchases, help, sign out and delete account. Keep it to four short groups. The Matches caste
  filter only narrows the view; the saved caste preference changes only in Settings or Edit details.
- **"Don't show"** (`services/hidden.ts`): a viewing choice **per person**, not per profile. Anyone (parent,
  bride/groom, well-wisher) may hide a profile for themselves; it leaves their own Matches, Favourites and Kalyana
  Virunthu ("Hidden · Undo"; Settings → Hidden profiles to show again). It never touches invites: theirs still
  arrive to be answered, ours stay as they are (founder, 2026-12-07).
- **Still looking?** (`services/statusCheck.ts`): inactive profiles are asked every quarter; paused and married
  profiles never appear in Matches, attendee lists or others' Favourites ("No longer available" where already saved).
  Only the candidate and family answer it, never well-wishers.
- **Who we serve (founder, 2026-12-11):** Hindu families of every caste, with caste no bar
  kept. Religion is asked at sign-up, before any profile is made; any other religion stops there on the "not yet
  launched for your community" screen (`app/community.tsx`), with "Keep me updated". Existing profiles with another
  religion are hidden (not deleted) and see only that screen; profiles with no religion yet are asked once. One list:
  `SERVED_RELIGIONS` in `services/community.ts`, mirrored by `religion_served()` (latest in
  `supabase/migrations/20261211000015_hindu_only.sql`), which also enforces it on the server, and by `SERVED` in
  `supabase/functions/chat-open`. Change all three together. Wording stays warm: focus, not opposition to any faith or to marriages across religions.
- **Religion & caste preference:** each profile says whether matches must share its religion (`same`/`any`) and,
  when a caste is given, caste (`same`, `any` = caste no bar, or `chosen` castes). The feed applies it **both ways**
  (`accepts()` in `services/discovery.ts`; the feed RPC/RLS must do the same in Supabase). Sub-caste is optional.
  Partner preferences marked **must-have** (age, height, education, marital status, location, diet) also apply
  both ways (`meetsMustHaves()`); nice-to-haves never hide anyone. Profiles run by the same family never see each other.
- Never remove a core piece (family roles, events) because of a passing remark — ask the user first.
- Access rules live in one place on the client (`services/permissions.ts`) and are **enforced by Supabase Row
  Level Security** on the server. The UI hiding a button is never the security boundary.
- **Verified tick:** `Profile.verifiedAt` belongs to the bride/groom only and is set only by the server verification
  flow (Aadhaar via a KYC provider, PLAN.md Phase 5), never from the app. Show it with `components/VerifiedBadge.tsx`
  right after the name, and show nothing when a profile isn't verified.
- Privacy defaults are on:
  - photos stay hidden (initial + "Photo after acceptance") until an interest is accepted;
  - contact is a **parent's or guardian's** mobile only (`services/contacts.ts`): other families see the relation,
    name and work, whichever are known ("Father · Murugan Subramaniam · Retired teacher"), and the number masked to
    the last two digits ("+91 ***** ***21"); in full with tap to call once an invite is accepted. The service masks
    it; never send the full number to a screen that may not show it; a family may choose "Everyone" for photos on the Photos screen (`photoVisibility`, = `blur_photos = false`);
  - at an event, a user is visible only to other attendees of that same event, and only after turning
    visibility on for that event (default off);
  - invitation images are never shown to other users.
- **Profile fields:** only ask what a family would openly discuss. Don't add questions people would answer
  falsely in front of their parents (e.g. smoking, drinking). Keep onboarding to the essentials in PLAN.md §1b.
- **Home is the matches feed**, like a standard matrimony app, with filters up front; the wedding feature shows
  as the **Kalyana Virunthu** section (founder's name; keep it). Tabs: Matches · Favourites · Weddings · Invites
  (received and sent) · Profile.
- **Words in the UI:** an interest is an **invite**; the button is **"Kadhaipoma?"** (Tamil "கதைப்போமா?") with the
  line "Invite their family to talk"; answers are **Accept** / **Not now**. Code and data keep `interest` names.
- **Conversations** open once an invite is accepted (`app/conversation/[id].tsx`, `canChat`), on CometChat family
  groups (`services/chat.ts`). They open from the other family's profile ("Open conversation"), and **Inbox → Active
  chats lists conversations** (founder, 2026-12-11; `services/chatInbox.ts`). No separate chat tab.
  New invites and acceptances show under the bell (top right); declines are never shown.
- **Sending an interest is never one tap:** the sender must give a reason and a line in their own words (both
  shown to the other side; the line is required, 25–200 characters) and confirm,
  and a profile may send at most **20 interests per 7 days**. Enforce both in the service/RPC, not just the UI.
  Shortlisting stays one tap.
- **Invited family/well-wishers** join with only name, relationship and a short paragraph about the bride/groom
  (`services/family.ts`). Don't make them go through the candidate onboarding.
  A **friend/well-wisher** can only view and recommend (shortlist): no editing, inviting or interests
  (`isWellWisher` in `services/permissions.ts`).
- **Income is private:** asked as a band (monthly salary for jobs, yearly for business/self-employed), always
  skippable, and shown only to the two families of an accepted interest. Never put it in `MatchProfile`, the
  feed, event lists or anything another family sees before acceptance.
- **Photos are optional** for a profile, but the **sender** of an interest from an event must have one (so the
  other family can recognise them at the venue). Accepting never needs a photo. Enforce it in the RPC, not just
  the UI.

## Design
- **Read `docs/DESIGN.md` before changing any screen** and follow it: tokens from `constants/theme.ts`, shared
  pieces from `components/ui.tsx` (Button, IconButton, Card, Pill, ScreenHeader, SectionHeader, EmptyState), Plus Jakarta
  Sans (`fonts.*`) for names and titles with the phone's font for body text, Cormorant Garamond (`fonts.brand`) only
  for the wordmark and signature moments, Ionicons for UI icons (no emoji as icons), one primary action per screen.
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
  Show only the icon and the name: never write what the symbol is ("Makara (crocodile)", "Drum"), anywhere
  in the app or in screen-reader labels. It confuses families (founder, 2026-12-06).
- Tab screens use `components/TabScreen.tsx` (white header, off-white content); stack headers use `stackHeader`
  from `constants/navigation.ts`. Wine fills are for the main button, active states and the signature surfaces
  (welcome, Kalyana Virunthu) only; gold is a small accent (porutham, horoscope). Photo placeholders are always
  pale (`portraitGradients`, `placeholderInk`, grey lock and words), never dark; only Kalyana Virunthu is a dark
  block (`virunthuGradient`).

## Code style
- Functional React components only. Strict TypeScript: explicit `interface`s for props and data, no `any`.
- Folders: UI components in `components/`, all Supabase queries in `services/` (screens never call `supabase`
  directly), shared types in `types/`.
- Each service exposes the same function signatures in mock mode and Supabase mode, so screens don't change when
  the backend is wired up.
- Supabase (Phase 5) is wired behind a switch: see `docs/SUPABASE.md`. With `EXPO_PUBLIC_USE_SUPABASE=1` services call
  `services/sb/*`; otherwise the mock. Keep both paths working, and add every database change as a new migration.
- Secrets: only `EXPO_PUBLIC_SUPABASE_URL` and `EXPO_PUBLIC_SUPABASE_ANON_KEY` may go in the app. (plus the `EXPO_PUBLIC_USE_SUPABASE` switch). Never put the
  service-role key or any third-party API key (SMS, astrology, OCR/LLM, Maps server key) in the client.
- Database changes go in `supabase/migrations/*.sql`, never as ad-hoc edits in the dashboard.
- **Horoscope engine** (porutham score, birth chart, paid reports): the app calls only the gateway in
  `app/api/horoscope/` via `services/horoscope.ts`; the gateway holds `HOROSCOPE_ENGINE_KEY` (`.env.local`). The
  engine and its password live outside the repo (`~/kadhaipoma-engine`). Never show a match as good/bad: score
  and reports only. See `docs/HOROSCOPE_ENGINE.md`.

## Reminders to raise (don't wait to be asked)
- **SMS login:** development uses email OTP. When starting PLAN.md Phase 5, remind the user to pick an SMS
  provider and start its registration (e.g. DLT in India). When Phase 5 is done, and before any real families are
  invited to test, prompt them to switch phone OTP on as the default sign-in.
- **End of Phase 2:** before starting Phase 3, remind the user of the "Before closing Phase 2, review these" list in
  PLAN.md (verified badge, report/block, photo privacy choices, privacy basics) and go through it with them.

## Verification
- ALWAYS run `npx tsc --noEmit` after creating or modifying files, and fix every error before saying the work is done.
- Also run `npx expo lint` when it's set up, and walk through the changed flow in the app when UI changes.
