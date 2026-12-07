import type { PhotoVisibility, Profile, ProfilePhoto } from '@/types/domain';
import { check, supabase } from '../supabase';
import { PHOTO_BUCKET, signPhotoLists } from './common';
import { updateFields } from './profiles';

/**
 * Photos in Supabase: images in the private `profile-photos` bucket ({profileId}/{id}.jpg and _thumb.jpg), one
 * row each in `profile_photos` with its place in the order (0 = main photo). Storage and table policies follow the
 * photo-visibility rule, so a photo can't be fetched before it may be seen.
 */

interface PhotoRow {
  id: string;
  profile_id: string;
  full_path: string;
  thumb_path: string;
  width: number;
  height: number;
  position: number;
  created_at: string;
}

async function rows(profileId: string): Promise<PhotoRow[]> {
  return check(
    await supabase().from('profile_photos').select('*').eq('profile_id', profileId).order('position').order('created_at'),
  ) as PhotoRow[];
}

async function toPhotos(list: PhotoRow[]): Promise<ProfilePhoto[]> {
  const [signed] = await signPhotoLists([
    list.map((r) => ({ id: r.id, uri: r.full_path, thumbUri: r.thumb_path, width: r.width, height: r.height, addedAt: r.created_at })),
  ]);
  return signed;
}

export async function listPhotos(profileId: string): Promise<ProfilePhoto[]> {
  return toPhotos(await rows(profileId));
}

async function upload(path: string, localUri: string): Promise<void> {
  const body = await (await fetch(localUri)).arrayBuffer();
  const { error } = await supabase().storage.from(PHOTO_BUCKET).upload(path, body, { contentType: 'image/jpeg', upsert: false });
  if (error) throw new Error('The photo couldn’t be uploaded. Please check your internet and try again.');
}

export async function addPhoto(
  profileId: string,
  photo: { uri: string; thumbUri: string; width: number; height: number },
  max: number,
): Promise<ProfilePhoto[]> {
  const current = await rows(profileId);
  if (current.length >= max) throw new Error(`You can add up to ${max} photos.`);
  const id = Math.random().toString(36).slice(2) + Date.now().toString(36);
  const full = `${profileId}/${id}.jpg`;
  const thumb = `${profileId}/${id}_thumb.jpg`;
  await upload(full, photo.uri);
  await upload(thumb, photo.thumbUri);
  const position = current.length ? Math.max(...current.map((r) => r.position)) + 1 : 0;
  const { error } = await supabase().from('profile_photos').insert({
    profile_id: profileId,
    full_path: full,
    thumb_path: thumb,
    width: photo.width,
    height: photo.height,
    position,
  });
  if (error) {
    await supabase().storage.from(PHOTO_BUCKET).remove([full, thumb]);
    throw new Error(error.message);
  }
  return listPhotos(profileId);
}

export async function removePhoto(profileId: string, photoId: string): Promise<ProfilePhoto[]> {
  const row = (await rows(profileId)).find((r) => r.id === photoId);
  if (row) {
    check(await supabase().from('profile_photos').delete().eq('id', photoId));
    await supabase().storage.from(PHOTO_BUCKET).remove([row.full_path, row.thumb_path]);
  }
  return listPhotos(profileId);
}

/** Saves a new order: the ids in the order wanted (first = main photo). */
export async function reorder(profileId: string, ids: string[]): Promise<ProfilePhoto[]> {
  await Promise.all(
    ids.map((id, position) => supabase().from('profile_photos').update({ position }).eq('id', id).eq('profile_id', profileId)),
  );
  return listPhotos(profileId);
}

export async function setPhotoVisibility(profileId: string, v: PhotoVisibility): Promise<Profile> {
  return updateFields(profileId, { photoVisibility: v });
}
