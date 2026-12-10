# Testing the CometChat family chat

Phones use the CometChat React Native UI Kit for the family conversation (`components/FamilyChat.tsx`); the web app
uses CometChat's React UI Kit (`components/FamilyChatWeb.tsx`, loaded only when a conversation opens). Both open the
same family group, so a phone and a browser see one conversation. Demo-data mode keeps the old Supabase chat
(`components/FamilyChatClassic.tsx`).

**Expo Go can no longer run the app.** The UI Kit has its own native code, so you need the Kadhaipoma
*development build* (a test app you install once). The JavaScript still comes live from your Mac, as with Expo Go.

## 1. Install the development build (Android)

1. Open the build page on your phone:
   https://expo.dev/accounts/satya-multithreads-team/projects/kadhaipoma/builds
   and pick the newest **development** build for Android.
2. Tap **Install** and download the APK. Android asks to allow installs from your browser: allow it, then install.
   (It's a test app signed by Expo; Play Protect may warn once.)
3. A new build is needed only when native code changes (new packages, app.json plugins or permissions). Normal code
   changes don't need one.

To make a new one: `npx eas-cli build --profile development --platform android`.

iPhone: needs the iPhone registered with your Apple developer account first (`npx eas-cli device:create`), then
`npx eas-cli build --profile development --platform ios`.

## 2. Start the app from the Mac

```bash
cd ~/kadhaipoma-chat
npx expo start --dev-client
```

The phone and Mac must be on the same Wi‑Fi. Open the Kadhaipoma (development) app on the phone: it lists the Mac's
server; tap it, or scan the QR code in the terminal with the phone's camera. If the networks differ, use
`npx expo start --dev-client --tunnel`.

`.env.local` must be in this folder with `EXPO_PUBLIC_USE_SUPABASE=1` (chat runs only in Supabase mode).

## 3. Test with two families

You need two accounts whose invite has been **accepted**, on two phones (or one phone and one Android emulator).

If you don't have such a pair yet:

1. Phone A: sign in with email (6-digit code) as a new account, e.g. a mother running her daughter's profile.
   Finish onboarding (religion Hindu, Jain, Sikh or Buddhist).
2. Phone B: sign in with a different email, and make a groom's profile (opposite gender, matching the other's
   must-have preferences so they see each other in Matches).
3. Phone A: Matches → open B's profile → **Kadhaipoma?** → pick a reason, write a line (25–200 characters), confirm.
4. Phone B: Invites → Received → **Accept**.

Then on either phone: open the other family's profile → **Open conversation**.

What to check:

- The chat opens with "{name}'s family" at the top and the line "Both families can read and write here."
- Messages arrive live on the other phone; "typing…" shows while the other side types.
- Each message shows the writer with their place in the family, e.g. "Sekar (Priya's father)", "Arun (groom)".
- Long-press a message: reply, react, copy, edit and delete work. There is no "reply in thread" and no
  "message privately".
- Attach a photo from the gallery and with the camera; record a voice message (hold the mic).
- Settings → language Tamil: the chat's own words (Today, typing…, Reply, Copy…) switch to Tamil.
- The keyboard never covers the box you type in; back returns to the profile.
- A family member linked to either profile sees the same chat once they open it. A friend/well-wisher can't open it.
- Sign out on one phone and sign in as someone else: they must not see the first person's chat.

## Web

```bash
npm run build:web          # writes web-build/ (also copies the chat kit's fonts next to its CSS)
```

Serve `web-build/` as a single-page app (every unknown path → `index.html`), sign in, and open a conversation the
same way. Try one family on a phone and the other in a browser: messages should appear on both.

## What runs where

| Piece | Where |
|---|---|
| App ID `168800411b0df3be3`, region `in` | `app.json` → `extra.cometchat` (public) |
| REST API key | Supabase secret `COMETCHAT_REST_API_KEY` only |
| Login token | Edge Function `chat-token` (for the signed-in user only) |
| Family group + members | Edge Function `chat-open` (checks the accepted invite and family membership) |

The group id is `fam_<smaller profile id>_<larger profile id>`. You can see groups, members and messages in the
CometChat dashboard.

## Known gaps (fine for this test)

- The profile's conversation preview still shows the old Supabase messages, not the CometChat ones.
- No push notifications yet (needs Firebase for Android and APNs for iPhone).
- Message metadata (`fromProfileId`) isn't attached yet; the writer's label comes from their chat name.
