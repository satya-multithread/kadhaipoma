# Kadhaipoma design guide

Read this before changing any screen. The goal: an app a family would trust with their son's or daughter's
future. It should feel **warm, calm and premium**, like a good wedding invitation, never like a generic template
or a dating app.

For UX rules and a final checklist, also use the UI UX Pro Max skill in `.claude/skills/ui-ux-pro-max` (how to run it:
CLAUDE.md, Design). This guide decides the look: its generic suggestions for dating apps (glassmorphism, aurora,
pink gradients) don't apply to Kadhaipoma.

Tokens live in `constants/theme.ts`; shared pieces in `components/ui.tsx`. Use them. Don't hard-code colours,
sizes or shadows in screens.

## 1. Character

- **Quiet and elegant: "quiet wine"** (refreshed 2026-12-07, founder: "elegant and minimalistic", after a popular
  Indian app she likes; we took its principles, not its branding). Warm off-white screens, pure white cards with
  soft hairlines, near-black text, lots of space. **Kanjeevaram wine is the one strong colour**: the main button,
  the active tab, links, selected chips and icons that act. **Gold is a small accent only**: the porutham score,
  rasi/star icons, the horoscope. Green only for good news (match reasons, invite sent).
- **One modern sans for headings.** Plus Jakarta Sans for screen titles, names and section headings; the phone's own
  font for body text, because it stays readable for parents and grandparents at any text size and has Tamil built
  in. Cormorant Garamond only for the wordmark and the signature moments (welcome, Kalyana Virunthu, "Married").
- **White frames, signature moments in wine.** Tab screens and stack screens have clean white headers (title left,
  light round icon buttons right, a hairline under the header once the content scrolls) and a white tab bar. The
  wine-and-gold look is kept for the two places that should feel special: the welcome screen and Kalyana Virunthu.
- **Respectful.** Copy speaks to families: plain, kind, specific. No slang, no hype, no exclamation marks except
  a greeting ("Vanakkam!").
- **Familiar.** Follow what Indian matrimony apps already taught families: profile cards, filters up front,
  shortlist and send interest on the card, horoscope match visible. Our twist (Kalyana Virunthu) is the only
  place we break the pattern, and it should look like the highlight it is.

## 2. Colour

| Token | Hex | Use |
|---|---|---|
| `bg` warm off-white | #FAF8F6 | every screen background |
| `surface` | #FFFFFF | cards, sheets, inputs, headers, the tab bar |
| `primary` Kanjeevaram wine | #6B1E33 | the main action per screen, active tab, links, selected chips, acting icons |
| `primaryTint` | wine at 6% | quiet chips, notes and icon circles (`primarySoft` #F4E8EB for progress tracks) |
| `accent` / `accentInk` / `accentSoft` | #B08A3E / #7A5A1C / #F6EFE0 | gold, small only: porutham pill, rasi/star icons, horoscope cards |
| `gold`, `ivory`, `ivorySoft` | #E3C27A, #FBF3E4, #F1E4D6 | only on wine (welcome, Kalyana Virunthu) |
| `success` / `successSoft` | #3B7650 / #E7F1EA | match reasons, invite sent |
| `danger` | #B3261E | a required step that's missing: red border and a line saying what to do |
| `text`, `muted`, `faint` | #1F1A1C, #6B6266, #9E9497 | three levels of text; never lighter than `faint` for anything people must read |
| `border` | #EEE9E4 | 1px hairlines on cards, inputs, headers and the tab bar |

Never large gold or tinted fills for notices: a notice is a white card (or a `primaryTint` note). Photo stand-ins
keep their jewel-tone gradients with a gold Cormorant initial. Never violet, neon, pink, pure black or pure grey.

## 3. Type

| Style | Face | Size | Use |
|---|---|---|---|
| `display` | Plus Jakarta Sans Bold | 21 / 26 | tab screen titles (in the white header) |
| `h1` | Plus Jakarta Sans Bold | 20 / 25 | detail-screen titles, names on the profile |
| `h2` | Plus Jakarta Sans SemiBold | 16 / 21 | section headings, card headings |
| `title` | Plus Jakarta Sans SemiBold | 16 / 21 | names on cards |
| `body` | system | 14.5 / 21 | reading text |
| `muted` | system | 13.5 / 19 | secondary lines |
| `caption` | Plus Jakarta Sans Medium | 12 | chips, meta; `overline` is uppercase, tracked |

Font families carry their weight (`fonts.display`, `fonts.semibold`, `fonts.medium`): never add `fontWeight` to them,
Android then picks the wrong face. Tamil text in a heading falls back to the phone's Tamil font, which is what we
want (Plus Jakarta Sans has no Tamil).

**Compact, like the apps families already use** (founder, 2026-12-11: the app looked bulky next to other
matrimony apps; large-text "senior" sizing is set aside for now and will be revisited). Body text is 14.5, secondary
13.5, buttons 46 tall; the phone's own text-size setting still enlarges everything for anyone who needs it. Every tappable thing is at least 44 tall (chips included). Text always scales with the phone's text-size
setting: never set `allowFontScaling={false}`, and lay rows out so they wrap. Label/value rows use `InfoRow` from
`components/ui.tsx`, which stacks the label above the value when large text is on. Icon-only buttons need an
`accessibilityLabel`; anything tappable needs an `accessibilityRole`.

One heading scale per screen. Section headings are short nouns ("More matches", "What the family says"), left
aligned on content screens.

## 4. Layout and spacing

- 4-point grid: `space(n)` = n × 4. Screen padding `space(4)` (16). Gap between cards `space(4)`.
  Inside a card `space(4)` padding, `space(3)` between groups.
- Radius: `radius.sm` 12 for inputs and buttons, `radius.md` 16 for cards, `radius.lg` 24 for sheets and
  hero blocks, `radius.pill` for chips and round icon buttons.
- One card style: white, `radius.md`, 1px `border`, the very light `shadow.card`. Never nest a card inside a card
  more than once.
- Every tappable thing is at least 44 pt tall and answers the press (opacity 0.85 or a 0.98 scale).

## 5. Components

- **Tab screens** use `components/TabScreen.tsx`: a white header with the title (`ScreenHeader`) on the left and
  light round icon buttons on the right (`IconButton`, the bell); the hairline under it appears once the content
  scrolls. Stack headers come from `constants/navigation.ts` (`stackHeader`: white, sans title, wine back arrow).
  The status bar is dark, except on the wine welcome screen.
- **Tab bar:** white, hairline on top, wine icon and label when active (filled icon), warm grey when idle.
- **Welcome:** white and calm. The Kadhaipoma wordmark (Cormorant, wine) with கதைப்போமா? under it, one promise,
  "How it works" between two hairlines (three steps with line icons in soft wine circles), the "Only on Kadhaipoma"
  wedding-invitation card, a small trust row, then "Get started" and "Already have an account? Sign in" pinned at
  the bottom. Language toggle top right.
- **Matches:** quick filter chips at the top (one tap for age, community, location, star, porutham) and a light bar
  fixed above the tab bar: **Sort** (current order underneath; a sheet with Best match, Newest, Nearest, Age) and
  **Filter** (how many are on; opens every filter on one page). "Best match" is porutham first only for families
  who follow astrology. The order is applied by the service (`fetchMatches(viewer, filters, sort)`), not the screen.
- **Forms** use `components/FormScroll.tsx` and pass the main button as `footer`: it rides above the keyboard, so
  nobody has to dismiss the keyboard to find it. The last text field's return key also submits.
  Don't grey out the main button while a required field is empty (people think the app is broken): keep it
  tappable, and on tap say what's missing (an alert on phones), turn that field's border `danger` red with a line
  under it, and focus it.
- **Dates and times** use `components/DateTimeField.tsx`: a field that opens the phone's own picker (Android's
  calendar and clock dialogs; on iPhone the wheel sits in a sheet and nothing changes until **Done**), then reads the
  value back in words ("Wednesday, 14 February 1996", "6:45 AM (morning)"). Never free-typed digits.
- **Rasis and stars** always appear with their traditional symbol (`components/AstroIcon.tsx`; table in
  `docs/ASTRO_SYMBOLS.md`): a small gold line icon beside the name, or a gold medallion where the sign is the
  subject. These are our own drawings; never use emoji or zodiac glyphs (♈) for them.
- **Place of birth** uses `components/PlaceField.tsx`: search, pick a real town, then a gold card shows the town,
  latitude/longitude and time zone so the family can check it before the horoscope is made. Search runs on
  Open-Meteo's free geocoder for now (non-commercial tier); before launch it moves behind a Supabase Edge Function
  with a licensed geocoder.

- **Buttons:** 52 tall, `radius.sm`. One `primary` per screen (solid wine, white text), `secondary` (white, 1.5px wine
  outline, wine text), `ghost` (text only), `gold` only on wine surfaces. Where two answers sit together they share
  the row: "Not now" outlined | "Accept" solid. Labels are a verb and an object: "Send interest", "Scan an invitation", never "Submit" or "OK".
- **Chips:** pill, white with hairline; selected = filled wine with white text. Info pills (`Pill`) are small and
  lightly tinted (muted, `primaryTint`, green for reasons, gold only for the horoscope), 13px medium, no border. Filter chips show the chosen
  value in place of the title, with a chevron.
- **Match card:** big photo (founder, 2026-12-07). The photo spans the card, square, cover-cropped, never squeezed.
  On it, white chips in all four corners: "Newly joined" top left (last 14 days), the round heart top right,
  "✦ Porutham 5.5/10" in gold ink bottom left (or "Horoscope not a priority"), and "View horoscope" with a planet
  icon bottom right (only when both sides follow astrology; the planet alone below 360pt wide). With no visible photo, a 200px pale band with
  the soft initial and a grey lock + "Photo after acceptance" under it. Below: name and
  age (sans 18), one muted facts line (height · community · degree · job · town), then up to two green reasons
  (the porutham is on the photo). Two buttons side by side: "Don't show" (outlined, ×) and the main action (Kadhaipoma? /
  Reply / Talk / Invite sent / Suggest). After "Don't show", a dark "Hidden · Undo" toast sits above the bottom
  bar for 6 seconds.
- **Contact on a profile:** a white card, "Father · Name · Work" (whichever are known), the number masked with a small lock and "Shown when
  your invite is accepted"; after acceptance the full number in wine, tap to call.
- **Photos:** locked until an interest is accepted (CLAUDE.md). The stand-in is a very pale warm tint
  (`portraitGradients`, a different gentle tint per person) with a Cormorant initial in soft wine
  (`placeholderInk`) and grey lock and words: calm, never dark or heavy (founder, 2026-12-07). Kalyana Virunthu
  is the one dark block (`virunthuGradient`: deep wine to near-black, ivory text, gold accents).
- **Icons:** Ionicons from `@expo/vector-icons`, outline when idle, filled when active. Emoji only inside
  friendly copy or empty states, never as UI icons.
- **Empty states:** an icon in a soft circle, one bold line, one sentence, one button.

## 6. Kalyana Virunthu

The product's signature. It sits after the first three matches, on a wine gradient block (`radius.lg`, thin gold
border) with a gold overline ("Only on Kadhaipoma"), an ivory serif title and one line of why. People in it are portrait
tiles showing who, which wedding and when. Keep the name; never shrink it to a plain list.

## 7. Copy

- Say what happens next and who sees what: "Her family will see your reason."
- Numbers with their meaning: "8 of 10 poruthams match", not "8/10" alone in body text (badges may shorten).
- No filler ("Unlock your journey", "Find your perfect match today"). No invented reviews or counts.

## 8. Never

- Fading every card in on scroll, parallax, carousels that move by themselves.
- A second brand colour, gradients on body text, drop shadows on text.
- Hiding privacy rules behind design: locked photos and hidden contacts always say why they're locked.
