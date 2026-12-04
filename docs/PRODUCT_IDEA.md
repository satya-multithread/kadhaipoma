# Kadhaipoma — Product Idea

> A standard matrimony platform (profiles, discovery, interests, chat) with one unique feature on top:
> users scan invitations to **weddings they're already attending**, and meet other singles (and their families)
> going to the same wedding — inside circles they already trust.
>
> **Who signs up (confirmed 2026-11-29):** either the bride/groom themselves, **or** a parent/guardian on their
> behalf. Linking the bride/groom and their family on the app is welcome but **never mandatory** — a parent can
> run a profile alone, and a bride/groom can use the app without family. When families are linked, they get a
> **family group chat** with the other side; the bride and groom can also talk **one-to-one**.

Captured 2026-11-29 from the founder's brief. This is the source of truth for the idea; keep it updated.

---

## 1. Conversational onboarding (bot)

- New users do **not** fill a long form. They chat with an onboarding bot.
- The bot asks **only what's critical for a match** (keep it short — ~5 minutes):
  who is creating the profile (self / parent / sibling / relative), name, gender, marital
  status, religion, community / caste (optional), mother tongue, **languages known**, city,
  education, profession, **where they work**, height, diet.
- Then a quick chip screen of **high-level interests**: favourite music directors, music
  they enjoy, types of movies they like, hobbies. These feed "interests in common" matching.
- Everything else (family details, income, lifestyle, more interests, fuller partner
  preferences) is optional and added later via a "Complete your profile" meter.
- Full field list and matching approach: `PLAN.md` §1b.
- The bot can be backed by an LLM later; the MVP uses a scripted flow with the same UX.

## 2. Birth details → horoscope we generate

- Date of birth, **time of birth**, and **place of birth** are captured through a
  **structured entry** step (date picker, time picker, place search) — not free chat,
  because accuracy matters.
- We generate the horoscope ourselves via an astrology API (rasi, nakshatra, lagna,
  dosha flags, chart). The user never has to upload a scanned jathagam.
- Horoscope compatibility (e.g. porutham / guna milan) can later feed match scoring.

## 3. ⭐ Invitation scan → event (the unique part)

- A user who has been invited to a **wedding** — anyone's: family, friend, colleague,
  neighbour — **scans the invitation**: a physical card (camera) or a digital invite
  (image / PDF). It must be a **real, in-person wedding**; online-only events are refused.
- **Launch is weddings only.** Other functions that families say matter for finding a match
  safely (e.g. a baby shower) get added after launch, based on feedback.
- While confirming, the user answers **"How do you know the couple?"** (bride's family,
  groom's family, friend, colleague, …).
- The system reads the invitation (OCR + LLM extraction) and pulls out:
  - bride's name, groom's name (and families, if printed)
  - venue name and address
  - date and time (muhurtham, reception, etc. — can be multiple sub-events)
- The venue is geocoded and the event is pinned on a map (Google Maps / Places).
  *Note: Google Maps doesn't allow apps to create public events on Maps itself — we
  create the event in our app and show it on an embedded Google map with directions.*
- Duplicate scans of the same wedding (same couple + venue + date) are **merged into
  one event**, so everyone invited to the same wedding lands in the same event.

## 4. ⭐ Event-based matchmaking

- On an event page, a user sees **other eligible singles (and their families) who are
  attending the same wedding** — people in common circles.
- The pitch: instead of a one-to-one stranger meeting like a dating app, families meet
  **at a wedding, with mutual friends and relatives present**. The trust and bond
  between families is much stronger.
- Flow: see attendees → express interest / "would like to be introduced" → if mutual,
  both families get a nudge to meet at the event (optionally via a mutual contact).
- Parents attend weddings too: a parent can scan an invitation for their son/daughter's
  profile, and the attendee list shows who from the family is coming.
- **Missing the day is fine.** Busy families often miss a request before the wedding, so the
  attendee list and event interests stay open until 30 days after it. The other side still
  sees "they hoped to meet you at the wedding".
- **Built-in conversation starter:** when an event interest is accepted, the chat opens with
  "How are you connected to the bride or groom?" — mutual friends/family make it easy to talk.

## Principles / guardrails (to design in from day one)

- **Opt-in visibility.** A user is only shown at an event if they choose
  "Show me to other families at this wedding". Default off per event.
- **Family-first, but optional.** A profile can be run by the bride/groom, by a parent/guardian,
  or by both once linked with an invite code. Families get a group chat with the other family;
  the bride and groom can also chat one-to-one.
- **Respect the host couple.** The bride/groom on the invitation are not users of
  the event's matchmaking; their names are used only to identify/merge the event.
  Don't display the invitation image to other users.
- **Verification.** Phone OTP at minimum; ID verification later. Only people who
  have scanned the same invitation can join an event.
- **Mutual-interest reveal.** Contact details are never shown until both sides accept.
- **Only ask what families openly discuss.** No questions on habits like smoking or
  drinking: families reject on them outright, so almost everyone answers falsely.
  Those conversations belong in the private one-to-one chat.
- **Photos optional, except to meet at an event.** A profile can go live without a photo,
  but sending an interest to meet at a wedding needs one, so the other family
  can recognise you at the venue.

## MVP build order

1. Bot onboarding + structured birth details + horoscope (API stubbed first)
2. Invitation scan → extracted event → map pin → event list
3. Event page with attendees + "introduce us" interest flow
4. Backend: auth, profiles, event merge, matching, notifications
