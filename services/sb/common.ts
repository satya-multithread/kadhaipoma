import type { Profile } from '@/types/domain';
import { supabase } from '../supabase';

/**
 * Shared helpers for the Supabase versions of the services (services/sb/*). The RPCs return camelCase JSON that
 * matches types/domain.ts; photos come back as storage paths and are swapped for short-lived signed links here.
 */

export const PHOTO_BUCKET = 'profile-photos';
const LINK_SECONDS = 60 * 60;

interface PhotoLike {
  uri: string;
  thumbUri: string;
}

/** Replaces storage paths with signed links (one request for all of them). Paths the user may not read drop out. */
export async function signPhotoLists<T extends PhotoLike>(lists: T[][]): Promise<T[][]> {
  const paths = [...new Set(lists.flat().flatMap((p) => [p.uri, p.thumbUri]))].filter((p) => p && !p.includes('://'));
  if (paths.length === 0) return lists;
  const { data, error } = await supabase().storage.from(PHOTO_BUCKET).createSignedUrls(paths, LINK_SECONDS);
  if (error) {
    console.warn('Photo links unavailable:', error.message);
    return lists.map(() => []);
  }
  const url = new Map(data.filter((d) => d.signedUrl).map((d) => [d.path, d.signedUrl]));
  return lists.map((list) =>
    list
      .filter((p) => url.has(p.uri))
      .map((p) => ({ ...p, uri: url.get(p.uri) ?? p.uri, thumbUri: url.get(p.thumbUri) ?? url.get(p.uri) ?? p.uri })),
  );
}

/** A profile from my_profiles / update RPCs, with signed photo links. */
export async function withSignedPhotos(profiles: Profile[]): Promise<Profile[]> {
  const signed = await signPhotoLists(profiles.map((p) => p.photos ?? []));
  return profiles.map((p, i) => normaliseProfile({ ...p, photos: signed[i] }));
}

/** JSON drops undefined but keeps null; the domain types use undefined for "not set". */
function normaliseProfile(p: Profile): Profile {
  const out = { ...p } as Record<string, unknown>;
  for (const [k, v] of Object.entries(out)) if (v === null && k !== 'candidateUserId' && k !== 'dateOfBirth') delete out[k];
  out.candidateUserId = p.candidateUserId ?? null;
  out.dateOfBirth = p.dateOfBirth ?? null;
  out.languagesKnown = p.languagesKnown ?? [];
  return out as unknown as Profile;
}

/** Turns undefined into null so a cleared field reaches the server as "clear it". */
export function patchOf(fields: Record<string, unknown>): Record<string, unknown> {
  return Object.fromEntries(Object.entries(fields).map(([k, v]) => [k, v === undefined ? null : v]));
}
