import type { Attendee, Gender, InterestStatus } from '@/types/domain';
import { API_URL, USE_MOCKS, delay } from './config';
import { db } from './mocks/db';

/**
 * Other eligible singles attending the same wedding, who have opted in to be visible.
 *
 * Production rules (enforced server-side, not here):
 *   - only users who scanned/confirmed the same invitation are in the event;
 *   - only users with visibleToOthers = true for THIS event are returned;
 *   - only the opposite of the viewer's gender, filtered by partner preferences;
 *   - the bride and groom of the wedding are never listed;
 *   - the viewer must be opted in too (no lurking);
 *   - paused and married profiles are never listed (quarterly "still looking?" check).
 */
export async function fetchAttendees(eventId: string, viewerGender?: Gender): Promise<Attendee[]> {
  if (!USE_MOCKS) {
    const res = await fetch(`${API_URL}/events/${eventId}/attendees`);
    if (!res.ok) throw new Error(`Couldn't load attendees (${res.status})`);
    return (await res.json()) as Attendee[];
  }

  await delay(700);
  const want: Gender = viewerGender === 'female' ? 'male' : 'female';
  // A profile that paused or married isn't listed (only personas live in db.profiles; the rest are demo rows).
  const listed = (id: string) => (db.profiles.get(id)?.status ?? 'active') === 'active';
  return MOCK_ATTENDEES.filter((a) => a.gender === want && listed(a.id));
}

/**
 * "We'd like to be introduced at the wedding."
 * Production: backend records the interest; if the other family already expressed
 * interest it becomes mutual and both families are notified (and optionally a
 * mutual relative is asked to make the introduction in person).
 * The sender needs at least one photo, so the other family can recognise them at the venue (CLAUDE.md; the RPC
 * checks the same). Accepting never needs one.
 */
export async function sendInterest(eventId: string, attendeeId: string, fromProfileId: string): Promise<InterestStatus> {
  if (!USE_MOCKS) {
    const res = await fetch(`${API_URL}/events/${eventId}/interests`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ attendeeId }),
    });
    if (!res.ok) throw new Error(`Couldn't send interest (${res.status})`);
    return ((await res.json()) as { status: InterestStatus }).status;
  }
  await delay(500);
  if ((db.profiles.get(fromProfileId)?.photos?.length ?? 0) === 0) {
    throw new Error('Add a photo first, so the other family can recognise you at the wedding.');
  }
  // Mock: one profile has already expressed interest in you.
  return attendeeId === 'a2' || attendeeId === 'b2' ? 'mutual' : 'sent';
}

const MOCK_ATTENDEES: Attendee[] = [
  { id: 'a1', name: 'Senthil K.', age: 29, gender: 'male', city: 'Chennai', profession: 'Product manager', community: 'Mudaliar', comingWith: 'Parents', relationToCouple: 'Groom’s college friend', mutualConnections: 6, horoscopeMatch: 8, verified: true },
  { id: 'a2', name: 'Vignesh R.', age: 31, gender: 'male', city: 'Bengaluru', profession: 'Cardiologist', comingWith: 'Family of 4', relationToCouple: 'Bride’s cousin', mutualConnections: 11, horoscopeMatch: 7 },
  { id: 'a3', name: 'Rahul M.', age: 28, gender: 'male', city: 'Coimbatore', profession: 'Chartered accountant', community: 'Gounder', comingWith: 'Mother', relationToCouple: 'Neighbour of the groom’s family', mutualConnections: 3, horoscopeMatch: 6 },
  { id: 'b1', name: 'Divya K.', age: 26, gender: 'female', city: 'Chennai', profession: 'Architect', community: 'Iyer', comingWith: 'Parents', relationToCouple: 'Bride’s colleague', mutualConnections: 5, horoscopeMatch: 8 },
  { id: 'b2', name: 'Priyanka N.', age: 27, gender: 'female', city: 'Madurai', profession: 'Data scientist', comingWith: 'Family of 3', relationToCouple: 'Groom’s cousin', mutualConnections: 9, horoscopeMatch: 7, verified: true },
  { id: 'b3', name: 'Sneha P.', age: 25, gender: 'female', city: 'Hyderabad', profession: 'Doctor (MBBS)', comingWith: 'Father & aunt', relationToCouple: 'Family friend of the bride', mutualConnections: 4, horoscopeMatch: 5 },
];
