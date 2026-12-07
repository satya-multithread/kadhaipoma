import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';
import type { PhotoVisibility, Profile, ProfilePhoto } from '@/types/domain';
import { USE_MOCKS, delay } from './config';
import * as sb from './sb/photos';
import { db } from './mocks/db';
import { canEditProfile } from './permissions';

/**
 * Profile photos (Phase 2, founder 2026-12-07). Optional; up to 6; the first is the main photo.
 * Who sees them: `photoVisibility` — 'accepted' (default: only families whose invite with this profile was
 * accepted) or 'everyone'. Before that, cards show the initial and "Photo after acceptance".
 *
 * Mock: the resized images stay on the phone (local uris) and are kept in the in-memory db.
 * Phase 5: a private Supabase Storage bucket (`photos/{profileId}/{id}.jpg` and `_thumb.jpg`), served only through
 * short-lived signed URLs that a policy gives out per the same visibility rule; the event-interest RPC checks the
 * sender has at least one photo.
 */

export const MAX_PHOTOS = 6;
const FULL_WIDTH = 1280;
const THUMB_WIDTH = 320;

export interface PreparedPhoto {
  uri: string;
  thumbUri: string;
  width: number;
  height: number;
}

/** Resizes a picked image to ~1280 px wide plus a small thumbnail (JPEG), before upload. */
export async function preparePhoto(sourceUri: string, sourceWidth: number): Promise<PreparedPhoto> {
  const full = await resize(sourceUri, Math.min(FULL_WIDTH, sourceWidth || FULL_WIDTH), 0.8);
  const thumb = await resize(full.uri, Math.min(THUMB_WIDTH, full.width), 0.7);
  return { uri: full.uri, thumbUri: thumb.uri, width: full.width, height: full.height };
}

export async function listPhotos(profileId: string): Promise<ProfilePhoto[]> {
  if (!USE_MOCKS) return sb.listPhotos(profileId);
  await delay(80);
  return [...(db.profiles.get(profileId)?.photos ?? [])];
}

/** Adds a prepared photo at the end (mock "upload"). The first photo ever added becomes the main photo. */
export async function addPhoto(userId: string, profileId: string, photo: PreparedPhoto): Promise<ProfilePhoto[]> {
  if (!USE_MOCKS) return sb.addPhoto(profileId, photo, MAX_PHOTOS);
  await delay(400);
  const p = guard(userId, profileId);
  const photos = p.photos ?? [];
  if (photos.length >= MAX_PHOTOS) throw new Error('You can add up to 6 photos.');
  const added: ProfilePhoto = {
    id: `ph-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    ...photo,
    addedAt: new Date().toISOString(),
  };
  return save(p, [...photos, added]);
}

export async function removePhoto(userId: string, profileId: string, photoId: string): Promise<ProfilePhoto[]> {
  if (!USE_MOCKS) return sb.removePhoto(profileId, photoId);
  await delay(150);
  const p = guard(userId, profileId);
  return save(
    p,
    (p.photos ?? []).filter((ph) => ph.id !== photoId),
  );
}

/** Moves a photo one place earlier (-1) or later (+1). Position 0 is the main photo. */
export async function movePhoto(
  userId: string,
  profileId: string,
  photoId: string,
  by: -1 | 1,
): Promise<ProfilePhoto[]> {
  if (!USE_MOCKS) {
    const ids = (await sb.listPhotos(profileId)).map((ph) => ph.id);
    const i = ids.indexOf(photoId);
    const j = i + by;
    if (i < 0 || j < 0 || j >= ids.length) return sb.listPhotos(profileId);
    [ids[i], ids[j]] = [ids[j], ids[i]];
    return sb.reorder(profileId, ids);
  }
  await delay(80);
  const p = guard(userId, profileId);
  const photos = [...(p.photos ?? [])];
  const i = photos.findIndex((ph) => ph.id === photoId);
  const j = i + by;
  if (i < 0 || j < 0 || j >= photos.length) return photos;
  [photos[i], photos[j]] = [photos[j], photos[i]];
  return save(p, photos);
}

/** Makes this photo the main one (moves it to the front). */
export async function setMainPhoto(userId: string, profileId: string, photoId: string): Promise<ProfilePhoto[]> {
  if (!USE_MOCKS) {
    const ids = (await sb.listPhotos(profileId)).map((ph) => ph.id);
    if (!ids.includes(photoId)) return sb.listPhotos(profileId);
    return sb.reorder(profileId, [photoId, ...ids.filter((x) => x !== photoId)]);
  }
  await delay(80);
  const p = guard(userId, profileId);
  const photos = p.photos ?? [];
  const main = photos.find((ph) => ph.id === photoId);
  if (!main) return [...photos];
  return save(p, [main, ...photos.filter((ph) => ph.id !== photoId)]);
}

/** Settings → "Who can see photos". */
export async function setPhotoVisibility(userId: string, profileId: string, v: PhotoVisibility): Promise<Profile> {
  if (!USE_MOCKS) return sb.setPhotoVisibility(profileId, v);
  await delay(120);
  const p = guard(userId, profileId);
  const next = { ...p, photoVisibility: v };
  db.profiles.set(profileId, next);
  return next;
}

// ───────────── helpers ─────────────

async function resize(uri: string, width: number, compress: number) {
  const ref = await ImageManipulator.manipulate(uri).resize({ width }).renderAsync();
  return ref.saveAsync({ compress, format: SaveFormat.JPEG });
}

function guard(userId: string, profileId: string): Profile {
  const profile = db.profiles.get(profileId);
  if (!profile) throw new Error('Profile not found');
  const links = db.familyLinks.filter((l) => l.profileId === profileId);
  // The bride/groom and family manage photos; friends and well-wishers can't.
  if (!canEditProfile(userId, { profile, links })) throw new Error('Only the family running this profile can change photos.');
  return profile;
}

function save(p: Profile, photos: ProfilePhoto[]): ProfilePhoto[] {
  db.profiles.set(p.id, { ...p, photos });
  return [...photos];
}
