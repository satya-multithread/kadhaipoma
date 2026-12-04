import type { InvitationExtraction, WeddingEvent } from '@/types/domain';
import { API_URL, USE_MOCKS, delay } from './config';

/**
 * Reads a wedding invitation image (photo of a printed card, or a screenshot of a
 * digital invite) and extracts the couple, venue, date and time.
 *
 * Production pipeline (backend `POST /invitations/parse`, multipart image):
 *   1. OCR — handles English + Indian scripts (Tamil, Telugu, Hindi…) and decorative fonts.
 *      A vision-capable LLM can do OCR + extraction in one step.
 *   2. Extraction to the InvitationExtraction JSON shape, with per-field confidence.
 *      Invitations often list several functions (muhurtham, reception) — pick the
 *      main ceremony and return the others as sub-events later.
 *   3. The user always reviews/edits the result before the event is created.
 *   4. Don't keep the raw invitation image longer than needed.
 */
export async function parseInvitation(imageUri: string): Promise<InvitationExtraction> {
  if (!USE_MOCKS) {
    const form = new FormData();
    form.append('image', { uri: imageUri, name: 'invitation.jpg', type: 'image/jpeg' } as unknown as Blob);
    const res = await fetch(`${API_URL}/invitations/parse`, { method: 'POST', body: form });
    if (!res.ok) throw new Error(`Couldn't read the invitation (${res.status})`);
    return (await res.json()) as InvitationExtraction;
  }

  await delay(1800);
  return {
    brideName: 'Priya Venkatesan',
    groomName: 'Arjun Raghavan',
    venueName: 'Sri Krishna Mahal',
    venueAddress: 'Anna Salai, Teynampet, Chennai 600018',
    date: nextSaturday(),
    time: '09:00',
    confidence: 0.86,
  };
}

/**
 * Venue address -> coordinates. Production: backend calls Google Geocoding / Places
 * (key stays server-side) and also returns a place_id for "Open in Google Maps".
 */
export async function geocodeVenue(venueName: string, address: string) {
  if (!USE_MOCKS) {
    const res = await fetch(`${API_URL}/geocode?q=${encodeURIComponent(`${venueName}, ${address}`)}`);
    if (!res.ok) throw new Error(`Couldn't find the venue on the map (${res.status})`);
    return (await res.json()) as WeddingEvent['coords'];
  }
  await delay(400);
  return { latitude: 13.0418, longitude: 80.2441 }; // Teynampet, Chennai
}

export function googleMapsUrl(e: Pick<WeddingEvent, 'venueName' | 'venueAddress'>) {
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${e.venueName}, ${e.venueAddress}`)}`;
}

function nextSaturday() {
  const d = new Date();
  d.setDate(d.getDate() + ((6 - d.getDay() + 7) % 7 || 7));
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}
