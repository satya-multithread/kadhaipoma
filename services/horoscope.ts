import type { BirthDetails, Horoscope } from '@/types/domain';
import { API_URL, USE_MOCKS, delay } from './config';

const RASIS = ['Mesham', 'Rishabam', 'Mithunam', 'Kadagam', 'Simmam', 'Kanni', 'Thulam', 'Viruchigam', 'Dhanusu', 'Magaram', 'Kumbam', 'Meenam'];
const NAKSHATRAS = [
  'Ashwini', 'Bharani', 'Krittika', 'Rohini', 'Mrigashira', 'Ardra', 'Punarvasu', 'Pushya', 'Ashlesha',
  'Magha', 'Purva Phalguni', 'Uttara Phalguni', 'Hasta', 'Chitra', 'Swati', 'Vishakha', 'Anuradha', 'Jyeshtha',
  'Mula', 'Purva Ashadha', 'Uttara Ashadha', 'Shravana', 'Dhanishta', 'Shatabhisha', 'Purva Bhadrapada', 'Uttara Bhadrapada', 'Revati',
];

/**
 * Generates the horoscope from birth details.
 *
 * Production: the backend calls an astrology provider (e.g. Prokerala, AstrologyAPI,
 * VedicAstroAPI) with DOB + TOB + lat/long + timezone of the birth place, and returns
 * rasi / nakshatra / lagna / doshas plus the chart. Keep the provider key server-side.
 *
 * Mock: deterministic values derived from the inputs, so the same person always gets
 * the same result. NOT astrologically meaningful.
 */
export async function generateHoroscope(birth: BirthDetails): Promise<Horoscope> {
  if (!USE_MOCKS) {
    const res = await fetch(`${API_URL}/horoscope`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(birth),
    });
    if (!res.ok) throw new Error(`Horoscope service failed (${res.status})`);
    return (await res.json()) as Horoscope;
  }

  await delay(1200);
  const seed = hash(`${birth.birthDate}T${birth.birthTime}@${birth.birthPlace.toLowerCase()}`);
  const nak = seed % 27;
  return {
    rasi: RASIS[Math.floor((nak * 12) / 27)],
    nakshatra: NAKSHATRAS[nak],
    pada: (seed % 4) + 1,
    lagna: RASIS[(seed >>> 3) % 12],
    doshas: [
      { name: 'Chevvai (Mangal) dosham', present: (seed >>> 5) % 4 === 0 },
      { name: 'Rahu–Ketu dosham', present: (seed >>> 7) % 5 === 0 },
    ],
    source: 'mock',
  };
}

function hash(s: string) {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}
