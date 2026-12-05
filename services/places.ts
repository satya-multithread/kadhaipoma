import type { Place } from '@/types/domain';

/**
 * Place search for the birth place: resolves what the family types to one real town with its latitude, longitude
 * and time zone, which the horoscope needs.
 *
 * Now: Open-Meteo's free geocoding (GeoNames data, no key, only the typed place name is sent).
 * Its free tier is for non-commercial use, so before launch (Phase 5) this moves behind a Supabase Edge Function
 * with a licensed geocoder (e.g. Google Places). Same function signature, so screens don't change.
 */
const ENDPOINT = 'https://geocoding-api.open-meteo.com/v1/search';

interface OpenMeteoResult {
  id: number;
  name: string;
  latitude: number;
  longitude: number;
  timezone?: string;
  country?: string;
  country_code?: string;
  admin1?: string;
  admin2?: string;
  population?: number;
}

export async function searchPlaces(query: string, signal?: AbortSignal): Promise<Place[]> {
  const q = query.trim();
  if (q.length < 2) return [];
  const url = `${ENDPOINT}?name=${encodeURIComponent(q)}&count=10&language=en&format=json`;
  const res = await fetch(url, { signal });
  if (!res.ok) throw new Error('Place search isn’t available right now. Please try again.');
  const json = (await res.json()) as { results?: OpenMeteoResult[] };
  return (json.results ?? [])
    .filter((r) => r.timezone)
    .sort((a, b) => indiaFirst(a) - indiaFirst(b) || (b.population ?? 0) - (a.population ?? 0))
    .map((r) => ({
      id: String(r.id),
      name: r.name,
      region: [r.admin2 && r.admin2 !== r.name ? r.admin2 : null, r.admin1].filter(Boolean).join(', '),
      country: r.country ?? '',
      countryCode: r.country_code ?? '',
      latitude: r.latitude,
      longitude: r.longitude,
      timezone: r.timezone ?? '',
    }));
}

const indiaFirst = (r: OpenMeteoResult) => (r.country_code === 'IN' ? 0 : 1);

/** "Salem, Tamil Nadu, India" */
export function placeLabel(p: Place) {
  const region = p.region.split(', ').pop();
  return [p.name, region, p.country].filter(Boolean).join(', ');
}

/** "11.6538° N, 78.1554° E" */
export function formatCoordinates(lat: number, lon: number) {
  return `${Math.abs(lat).toFixed(4)}° ${lat >= 0 ? 'N' : 'S'}, ${Math.abs(lon).toFixed(4)}° ${lon >= 0 ? 'E' : 'W'}`;
}

/** "Asia/Kolkata (India Standard Time, UTC+5:30)" for India; the time zone name elsewhere. */
export function formatTimezone(tz: string) {
  return tz === 'Asia/Kolkata' || tz === 'Asia/Calcutta' ? 'India Standard Time (UTC+5:30)' : tz.replace(/_/g, ' ');
}
