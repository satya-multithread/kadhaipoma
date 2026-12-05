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

- **Warm, not loud.** Ivory background, deep kumkum red as the one brand colour, marigold gold for anything
  "special" (horoscope, Kalyana Virunthu, shortlist). Green only for good news (match reasons, interest sent).
- **Wedding-invitation type.** A serif display face (Fraunces) for names and screen titles; the system font for
  everything else. Never more than these two.
- **Respectful.** Copy speaks to families: plain, kind, specific. No slang, no hype, no exclamation marks except
  a greeting ("Vanakkam!").
- **Familiar.** Follow what Indian matrimony apps already taught families: big profile cards, filters up front,
  shortlist and send interest on the card, horoscope match visible. Our twist (Kalyana Virunthu) is the only
  place we break the pattern, and it should look like the highlight it is.

## 2. Colour

| Token | Use |
|---|---|
| `bg` ivory | every screen background |
| `surface` white | cards, sheets, inputs |
| `primary` kumkum | the one main action per screen, active tab, selected chips |
| `primarySoft` | tinted backgrounds behind primary text |
| `accent` marigold / `accentSoft` / `accentInk` | horoscope, shortlist, Kalyana Virunthu |
| `success` / `successSoft` | match reasons, interest sent |
| `text`, `muted`, `faint` | three levels of text; never lighter than `faint` for anything people must read |
| `border` | hairlines; prefer a soft shadow (`shadow.card`) over a heavy border |

Never use violet, neon, pure black or pure grey. Text on any coloured background must stay readable (4.5:1).

## 3. Type

| Style | Face | Size | Use |
|---|---|---|---|
| `display` | Fraunces | 30 | screen titles on tab screens |
| `h1` | Fraunces | 26 | detail-screen titles, names on the profile |
| `h2` | system, 700 | 18 | section headings |
| `title` | Fraunces | 20 | names on cards |
| `body` | system | 15 / 22 | reading text |
| `muted` | system | 14 / 20 | secondary lines |
| `caption` | system, 600 | 12 | chips, meta, overlines (`overline` is uppercase, tracked) |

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

- **Buttons:** one `primary` per screen (filled kumkum), `secondary` (white with kumkum outline), `ghost`
  (text only). Labels are a verb and an object: "Send interest", "Scan an invitation", never "Submit" or "OK".
- **Chips:** pill, white with hairline; selected = filled kumkum with white text. Filter chips show the chosen
  value in place of the title, with a chevron.
- **Match card:** a large portrait area on top (photo, or the blurred/locked or monogram stand-in), name and age
  in serif over the gradient, the porutham badge top-right, then two fact lines with icons, up to three reason
  chips, and the actions row (Shortlist, Send interest). The whole top half opens the profile.
- **Photos:** blurred and locked until an interest is accepted (CLAUDE.md). The stand-in is a warm gradient with
  a serif monogram, so a profile without a photo still looks cared for, never like an error.
- **Icons:** Ionicons from `@expo/vector-icons`, outline when idle, filled when active. Emoji only inside
  friendly copy or empty states, never as UI icons.
- **Empty states:** an icon in a soft circle, one serif line, one sentence, one button.

## 6. Kalyana Virunthu

The product's signature. It sits after the first three matches, on a warm gold gradient block (`radius.lg`)
with a small overline ("Only on Kadhaipoma"), a serif title and one line of why. People in it are portrait
tiles showing who, which wedding and when. Keep the name; never shrink it to a plain list.

## 7. Copy

- Say what happens next and who sees what: "Her family will see your reason."
- Numbers with their meaning: "8 of 10 poruthams match", not "8/10" alone in body text (badges may shorten).
- No filler ("Unlock your journey", "Find your perfect match today"). No invented reviews or counts.

## 8. Never

- Fading every card in on scroll, parallax, carousels that move by themselves.
- A second brand colour, gradients on body text, drop shadows on text.
- Hiding privacy rules behind design: locked photos and hidden contacts always say why they're locked.
