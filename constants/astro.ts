/**
 * The 12 rasis and 27 nakshatras with their Tamil names and traditional symbols. Each `key` matches a drawing in
 * components/astroGlyphs.ts. Reference table: docs/ASTRO_SYMBOLS.md.
 */
export interface AstroSign {
  key: string;
  /** As the app writes it, e.g. "Simmam", "Uttara Phalguni". */
  name: string;
  /** Tamil script. */
  tamil: string;
  /** Tamil name in English letters, e.g. "Uthiram". */
  tamilName: string;
  /** What the icon shows. */
  symbol: string;
  /** Other spellings people use, matched case-insensitively. */
  aliases: string[];
}

export const RASI_SIGNS: AstroSign[] = [
  { key: 'mesham', name: 'Mesham', tamil: 'மேஷம்', tamilName: 'Mesham', symbol: 'Ram', aliases: ['Mesha', 'Aries'] },
  { key: 'rishabam', name: 'Rishabam', tamil: 'ரிஷபம்', tamilName: 'Rishabam', symbol: 'Bull', aliases: ['Vrishabha', 'Rishabham', 'Taurus'] },
  { key: 'mithunam', name: 'Mithunam', tamil: 'மிதுனம்', tamilName: 'Mithunam', symbol: 'Couple (twins)', aliases: ['Mithuna', 'Gemini'] },
  { key: 'kadagam', name: 'Kadagam', tamil: 'கடகம்', tamilName: 'Kadagam', symbol: 'Crab', aliases: ['Karkata', 'Karkataka', 'Cancer'] },
  { key: 'simmam', name: 'Simmam', tamil: 'சிம்மம்', tamilName: 'Simmam', symbol: 'Lion', aliases: ['Simha', 'Leo'] },
  { key: 'kanni', name: 'Kanni', tamil: 'கன்னி', tamilName: 'Kanni', symbol: 'Maiden holding a lamp', aliases: ['Kanya', 'Virgo'] },
  { key: 'thulam', name: 'Thulam', tamil: 'துலாம்', tamilName: 'Thulam', symbol: 'Scales', aliases: ['Tula', 'Thula', 'Libra'] },
  { key: 'viruchigam', name: 'Viruchigam', tamil: 'விருச்சிகம்', tamilName: 'Viruchigam', symbol: 'Scorpion', aliases: ['Vrischika', 'Scorpio'] },
  { key: 'dhanusu', name: 'Dhanusu', tamil: 'தனுசு', tamilName: 'Dhanusu', symbol: 'Bow and arrow', aliases: ['Dhanus', 'Dhanu', 'Sagittarius'] },
  { key: 'magaram', name: 'Magaram', tamil: 'மகரம்', tamilName: 'Magaram', symbol: 'Makara (crocodile)', aliases: ['Makara', 'Makaram', 'Capricorn'] },
  { key: 'kumbam', name: 'Kumbam', tamil: 'கும்பம்', tamilName: 'Kumbam', symbol: 'Water pot', aliases: ['Kumbha', 'Kumbham', 'Aquarius'] },
  { key: 'meenam', name: 'Meenam', tamil: 'மீனம்', tamilName: 'Meenam', symbol: 'Two fish', aliases: ['Meena', 'Pisces'] },
];

export const NAKSHATRA_SIGNS: AstroSign[] = [
  { key: 'ashwini', name: 'Ashwini', tamil: 'அஸ்வினி', tamilName: 'Aswini', symbol: 'Horse’s head', aliases: ['Ashvini', 'Asvini'] },
  { key: 'bharani', name: 'Bharani', tamil: 'பரணி', tamilName: 'Bharani', symbol: 'Hearth with a pot (adupu)', aliases: ['Barani'] },
  { key: 'krittika', name: 'Krittika', tamil: 'கார்த்திகை', tamilName: 'Karthigai', symbol: 'Spear (vel)', aliases: ['Karthikai', 'Kritika'] },
  { key: 'rohini', name: 'Rohini', tamil: 'ரோகிணி', tamilName: 'Rohini', symbol: 'Cart', aliases: [] },
  { key: 'mrigashira', name: 'Mrigashira', tamil: 'மிருகசீரிடம்', tamilName: 'Mirugasirisham', symbol: 'Deer’s head', aliases: ['Mrigasheersham', 'Mrigasira', 'Mirugaseeridam'] },
  { key: 'ardra', name: 'Ardra', tamil: 'திருவாதிரை', tamilName: 'Thiruvathirai', symbol: 'Teardrop', aliases: ['Arudra', 'Thiruvaathirai'] },
  { key: 'punarvasu', name: 'Punarvasu', tamil: 'புனர்பூசம்', tamilName: 'Punarpoosam', symbol: 'Bow and quiver', aliases: ['Punarpusam'] },
  { key: 'pushya', name: 'Pushya', tamil: 'பூசம்', tamilName: 'Poosam', symbol: 'Flower', aliases: ['Pusam', 'Pushyam'] },
  { key: 'ashlesha', name: 'Ashlesha', tamil: 'ஆயில்யம்', tamilName: 'Ayilyam', symbol: 'Coiled serpent', aliases: ['Aayilyam', 'Aslesha'] },
  { key: 'magha', name: 'Magha', tamil: 'மகம்', tamilName: 'Magam', symbol: 'Royal throne', aliases: ['Makam', 'Magham'] },
  { key: 'purva_phalguni', name: 'Purva Phalguni', tamil: 'பூரம்', tamilName: 'Pooram', symbol: 'Swing (oonjal)', aliases: ['Pooram', 'Puram'] },
  { key: 'uttara_phalguni', name: 'Uttara Phalguni', tamil: 'உத்திரம்', tamilName: 'Uthiram', symbol: 'Cot on four legs', aliases: ['Uthiram', 'Uttaram'] },
  { key: 'hasta', name: 'Hasta', tamil: 'அஸ்தம்', tamilName: 'Hastham', symbol: 'Open hand', aliases: ['Hastham', 'Astham'] },
  { key: 'chitra', name: 'Chitra', tamil: 'சித்திரை', tamilName: 'Chithirai', symbol: 'Bright jewel', aliases: ['Chithirai', 'Chitrai'] },
  { key: 'swati', name: 'Swati', tamil: 'சுவாதி', tamilName: 'Swathi', symbol: 'Young shoot in the wind', aliases: ['Swathi', 'Svati'] },
  { key: 'vishakha', name: 'Vishakha', tamil: 'விசாகம்', tamilName: 'Visakam', symbol: 'Arch with a mango-leaf thoranam', aliases: ['Visakam', 'Visaakam', 'Vishaka'] },
  { key: 'anuradha', name: 'Anuradha', tamil: 'அனுஷம்', tamilName: 'Anusham', symbol: 'Lotus', aliases: ['Anusham'] },
  { key: 'jyeshtha', name: 'Jyeshtha', tamil: 'கேட்டை', tamilName: 'Kettai', symbol: 'Umbrella', aliases: ['Kettai', 'Jyeshta'] },
  { key: 'mula', name: 'Mula', tamil: 'மூலம்', tamilName: 'Moolam', symbol: 'Bunch of roots tied together', aliases: ['Moolam', 'Moola'] },
  { key: 'purva_ashadha', name: 'Purva Ashadha', tamil: 'பூராடம்', tamilName: 'Pooradam', symbol: 'Hand fan', aliases: ['Pooradam', 'Pooraadam'] },
  { key: 'uttara_ashadha', name: 'Uttara Ashadha', tamil: 'உத்திராடம்', tamilName: 'Uthiradam', symbol: 'Elephant tusk', aliases: ['Uthiradam', 'Uthiraadam'] },
  { key: 'shravana', name: 'Shravana', tamil: 'திருவோணம்', tamilName: 'Thiruvonam', symbol: 'Three footprints', aliases: ['Thiruvonam', 'Sravana', 'Shravanam'] },
  { key: 'dhanishta', name: 'Dhanishta', tamil: 'அவிட்டம்', tamilName: 'Avittam', symbol: 'Drum (mridangam)', aliases: ['Avittam', 'Dhanishtha'] },
  { key: 'shatabhisha', name: 'Shatabhisha', tamil: 'சதயம்', tamilName: 'Sadhayam', symbol: 'Empty circle ringed by stars', aliases: ['Sadayam', 'Sathayam', 'Chathayam', 'Shatabhishak'] },
  { key: 'purva_bhadrapada', name: 'Purva Bhadrapada', tamil: 'பூரட்டாதி', tamilName: 'Poorattathi', symbol: 'Sword', aliases: ['Poorattathi', 'Purattathi'] },
  { key: 'uttara_bhadrapada', name: 'Uttara Bhadrapada', tamil: 'உத்திரட்டாதி', tamilName: 'Uthirattathi', symbol: 'Serpent in the water', aliases: ['Uthirattathi', 'Uttarattathi'] },
  { key: 'revati', name: 'Revati', tamil: 'ரேவதி', tamilName: 'Revathi', symbol: 'Fish', aliases: ['Revathi'] },
];

const norm = (s: string) => s.toLowerCase().replace(/[^a-z]/g, '');

function indexOf(signs: AstroSign[]): Map<string, AstroSign> {
  const m = new Map<string, AstroSign>();
  for (const sign of signs) for (const n of [sign.name, sign.tamilName, ...sign.aliases]) m.set(norm(n), sign);
  return m;
}

const RASI_BY_NAME = indexOf(RASI_SIGNS);
const NAKSHATRA_BY_NAME = indexOf(NAKSHATRA_SIGNS);

export type AstroKind = 'rasi' | 'nakshatra';

/** Finds a rasi or nakshatra by any common spelling ("Uthiram", "Uttara Phalguni"). */
export function findSign(kind: AstroKind, name: string): AstroSign | undefined {
  return (kind === 'rasi' ? RASI_BY_NAME : NAKSHATRA_BY_NAME).get(norm(name));
}
