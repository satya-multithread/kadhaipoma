# Rasi and nakshatra symbols

Each rasi and nakshatra has a traditional South Indian symbol. The app draws its own line icon of each
(`components/astroGlyphs.ts`, original drawings) and shows it beside the name wherever a rasi or star appears:
match cards, a profile's Horoscope section, your own horoscope card, and the rasi filter. Use
`<AstroIcon kind="rasi" | "nakshatra" name=… />` or `<RasiStar rasi nakshatra />` from `components/AstroIcon.tsx`;
names are matched in any common spelling (Uthiram = Uttara Phalguni).

**Icon only, no description (founder, 2026-12-06).** The tables below are for building the icons. The app never
writes what a symbol is ("Makara (crocodile)", "Drum (mridangam)"), on screen or in screen-reader labels: it
confuses families. Show the icon with the rasi or star name only.

Symbols differ a little between texts. Where a source gives several, we picked the one most familiar in Tamil
homes and easiest to recognise at a small size; the alternatives are noted.

## Rasis

| # | Name in the app | Tamil | Symbol |
|---|---|---|---|
| 1 | Mesham | மேஷம் | Ram |
| 2 | Rishabam | ரிஷபம் | Bull |
| 3 | Mithunam | மிதுனம் | Couple (twins) |
| 4 | Kadagam | கடகம் | Crab |
| 5 | Simmam | சிம்மம் | Lion |
| 6 | Kanni | கன்னி | Maiden holding a lamp |
| 7 | Thulam | துலாம் | Scales |
| 8 | Viruchigam | விருச்சிகம் | Scorpion |
| 9 | Dhanusu | தனுசு | Bow and arrow |
| 10 | Magaram | மகரம் | Makara (crocodile) |
| 11 | Kumbam | கும்பம் | Water pot |
| 12 | Meenam | மீனம் | Two fish |

## Nakshatras

| # | Name in the app | Tamil | Symbol | Notes |
|---|---|---|---|---|
| 1 | Ashwini | Aswini (அஸ்வினி) | Horse’s head |  |
| 2 | Bharani | Bharani (பரணி) | Hearth with a pot (adupu) | Texts give a yoni; we use the Tamil *adupu* (hearth) instead, which suits a family app. |
| 3 | Krittika | Karthigai (கார்த்திகை) | Spear (vel) | Also a knife or razor; we use the vel (spear), tied to Karthigai and Murugan. |
| 4 | Rohini | Rohini (ரோகிணி) | Cart | Also a temple or banyan tree. |
| 5 | Mrigashira | Mirugasirisham (மிருகசீரிடம்) | Deer’s head |  |
| 6 | Ardra | Thiruvathirai (திருவாதிரை) | Teardrop | Also a diamond or a human head. |
| 7 | Punarvasu | Punarpoosam (புனர்பூசம்) | Bow and quiver |  |
| 8 | Pushya | Poosam (பூசம்) | Flower | Also a cow’s udder, or an arrow and circle. |
| 9 | Ashlesha | Ayilyam (ஆயில்யம்) | Coiled serpent |  |
| 10 | Magha | Magam (மகம்) | Royal throne |  |
| 11 | Purva Phalguni | Pooram (பூரம்) | Swing (oonjal) | Also the front legs of a bed. |
| 12 | Uttara Phalguni | Uthiram (உத்திரம்) | Cot on four legs | Also a hammock. |
| 13 | Hasta | Hastham (அஸ்தம்) | Open hand |  |
| 14 | Chitra | Chithirai (சித்திரை) | Bright jewel |  |
| 15 | Swati | Swathi (சுவாதி) | Young shoot in the wind | Also coral. |
| 16 | Vishakha | Visakam (விசாகம்) | Arch with a mango-leaf thoranam | Also a potter’s wheel. |
| 17 | Anuradha | Anusham (அனுஷம்) | Lotus | Also a triumphal arch. |
| 18 | Jyeshtha | Kettai (கேட்டை) | Umbrella | Also a circular amulet or earring. |
| 19 | Mula | Moolam (மூலம்) | Bunch of roots tied together | Also an elephant goad. |
| 20 | Purva Ashadha | Pooradam (பூராடம்) | Hand fan | Also an elephant tusk or winnowing basket. |
| 21 | Uttara Ashadha | Uthiradam (உத்திராடம்) | Elephant tusk | Also a small bed. |
| 22 | Shravana | Thiruvonam (திருவோணம்) | Three footprints | Also an ear. |
| 23 | Dhanishta | Avittam (அவிட்டம்) | Drum (mridangam) | Also a flute. |
| 24 | Shatabhisha | Sadhayam (சதயம்) | Empty circle ringed by stars | Said to be 1,000 flowers or stars. |
| 25 | Purva Bhadrapada | Poorattathi (பூரட்டாதி) | Sword | Also the front legs of a funeral cot, or a two-faced man. |
| 26 | Uttara Bhadrapada | Uthirattathi (உத்திரட்டாதி) | Serpent in the water | Also twins, or the back legs of a funeral cot. |
| 27 | Revati | Revathi (ரேவதி) | Fish | Also a pair of fish (drawn here for Meenam) or a drum. |

Sources checked: [Wikipedia, List of Nakshatras](https://en.wikipedia.org/wiki/List_of_Nakshatras) for symbols, and
[HinduPad](https://hindupad.com/tamil-nakshatra-names-nakshatras-list-in-tamil-astrology/) for Tamil spellings.
