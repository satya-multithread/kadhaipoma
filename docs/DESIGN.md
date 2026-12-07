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

- **Elite, not loud: "Kanjeevaram & temple gold".** Pearl ivory background, deep Kanjeevaram-silk wine as the one
  brand colour, antique temple gold as the one accent (horoscope, Kalyana Virunthu, shortlist, thin rules). Green
  only for good news (match reasons, interest sent). Restraint is what makes it premium: lots of space, one accent,
  no bright colours.
- **Wedding-invitation type.** Cormorant Garamond (bold) for names and screen titles; the system font for
  everything else, because it stays readable for parents and grandparents at any text size. Never more than these
  two.
- **Wine frames, ivory inside.** The frame of the app is wine and gold, like the welcome screen the founder chose:
  the welcome screen, every navigation header (wine, ivory serif title, gold back arrow), the wine band at the top of
  each tab screen, the tab bar (gold when active) and the Kalyana Virunthu block. The content in between stays light:
  ivory background, white cards, wine buttons. Gold buttons only on wine.

**Why this direction.** The UI UX Pro Max skill's luxury guidance (its "Luxury/Premium Brand" palette and "Luxury
Serif" type pairing) is one deep, dark primary, one muted gold accent, warm stone neutrals, a refined serif and
generous whitespace, avoiding cheap visuals and fast animation. Its wedding and dating suggestions (pink, glass,
script fonts) read as a party or dating app, not a family's choice, so we took the luxury structure and gave it a
Tamil wedding's colours: silk saree wine instead of black, temple gold instead of yellow gold.
- **Respectful.** Copy speaks to families: plain, kind, specific. No slang, no hype, no exclamation marks except
  a greeting ("Vanakkam!").
- **Familiar.** Follow what Indian matrimony apps already taught families: big profile cards, filters up front,
  shortlist and send interest on the card, horoscope match visible. Our twist (Kalyana Virunthu) is the only
  place we break the pattern, and it should look like the highlight it is.

## 2. Colour

| Token | Hex | Use |
|---|---|---|
| `bg` pearl ivory | #FAF7F2 | every screen background |
| `surface` | #FFFFFF | cards, sheets, inputs |
| `primary` Kanjeevaram wine | #6B1E33 | the one main action per screen, active tab, selected chips, signature surfaces (gradient to `primaryDark` #4A1222) |
| `primarySoft` | #F4E8EB | tinted backgrounds behind wine text |
| `accent` temple gold | #B08A3E | thin rules, icons, badges (decoration, not body text) |
| `accentInk` | #7A5A1C | gold text on light backgrounds (passes 4.5:1) |
| `accentSoft` | #F6EFE0 | gold-tinted backgrounds (porutham badge, shortlisted) |
| `gold` light gold | #E3C27A | text, icons, lines and the gold button on wine |
| `success` / `successSoft` | #3B7650 / #E7F1EA | match reasons, interest sent |
| `danger` | #B3261E | a required step that's missing: red border and a line saying what to do |
| `text`, `muted`, `faint` | #211A17, #6E645E, #A1978F | three levels of text; never lighter than `faint` for anything people must read |
| `border` | #E8E0D4 | hairlines; prefer a soft shadow (`shadow.card`) over a heavy border |

Photo stand-ins use jewel-tone gradients (wine, peacock, emerald, sandalwood, plum, copper) with a gold monogram.
Body text on wine uses soft ivory #F1E4D6. Never use violet, neon, pink, pure black or pure grey.

## 3. Type

| Style | Face | Size | Use |
|---|---|---|---|
| `display` | Cormorant Garamond Bold | 36 | screen titles on tab screens, with a short gold rule under them |
| `h1` | Cormorant Garamond Bold | 30 | detail-screen titles, names on the profile |
| `h2` | system, 700 | 18 | section headings |
| `title` | Cormorant Garamond Bold | 23 | names on cards, card headings (30 over a portrait) |
| `body` | system | 16 / 24 | reading text |
| `muted` | system | 15 / 22 | secondary lines |
| `caption` | system, 600 | 13 | chips, meta, overlines (`overline` is uppercase, tracked) |

**Readable for parents and grandparents** (2026-12-06): nothing people must read is smaller than 13; body text is
16. Every tappable thing is at least 44 tall (chips included). Text always scales with the phone's text-size
setting: never set `allowFontScaling={false}`, and lay rows out so they wrap. Label/value rows use `InfoRow` from
`components/ui.tsx`, which stacks the label above the value when large text is on. Icon-only buttons need an
`accessibilityLabel`; anything tappable needs an `accessibilityRole`.

One heading scale per screen. Section headings are short nouns ("More matches", "What the family says").

## 4. Layout and spacing

- 4-point grid: `space(n)` = n × 4. Screen padding `space(4)` (16). Gap between cards `space(4)`.
  Inside a card `space(4)` padding, `space(3)` between groups.
- Radius: `radius.sm` 10 for inputs and small tiles, `radius.md` 16 for cards, `radius.lg` 24 for sheets and
  hero blocks, `radius.pill` for chips and pill buttons.
- One card style: white, `radius.md`, `shadow.card`, hairline border. Never nest a card inside a card more than
  once.
- Every tappable thing is at least 44 pt tall and answers the press (opacity 0.85 or a 0.98 scale).

## 5. Components

- **Tab screens** use `components/TabScreen.tsx`: pass the title as `header` (a `ScreenHeader`), drawn on the wine
  band; the content scrolls on ivory beneath. Stack headers come from `constants/navigation.ts` (`wineHeader`). The
  status bar is light everywhere.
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

- **Buttons:** one `primary` per screen (filled wine), `gold` only on wine surfaces, `secondary` (white with wine outline), `ghost`
  (text only). Labels are a verb and an object: "Send interest", "Scan an invitation", never "Submit" or "OK".
- **Chips:** pill, white with hairline; selected = filled wine with white text. Filter chips show the chosen
  value in place of the title, with a chevron.
- **Match card:** a large portrait area on top (photo, or the blurred/locked or monogram stand-in), name and age
  in serif over the gradient, the porutham badge top-right, then two fact lines with icons, up to three reason
  chips, and the actions row (Shortlist, Send interest). The whole top half opens the profile.
- **Photos:** blurred and locked until an interest is accepted (CLAUDE.md). The stand-in is a jewel-tone gradient with
  a serif monogram, so a profile without a photo still looks cared for, never like an error.
- **Icons:** Ionicons from `@expo/vector-icons`, outline when idle, filled when active. Emoji only inside
  friendly copy or empty states, never as UI icons.
- **Empty states:** an icon in a soft circle, one serif line, one sentence, one button.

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
