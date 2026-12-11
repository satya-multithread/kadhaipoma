import { Ionicons } from '@expo/vector-icons';
import * as ImagePicker from 'expo-image-picker';
import React, { useEffect, useState } from 'react';
import { ActivityIndicator, Image, Platform, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Button, Card, styles } from '@/components/ui';
import { colors, radius, space } from '@/constants/theme';
import { canEditProfile } from '@/services/permissions';
import {
  MAX_PHOTOS,
  addPhoto,
  listPhotos,
  movePhoto,
  preparePhoto,
  removePhoto,
  setMainPhoto,
  setPhotoVisibility,
} from '@/services/photos';
import { getFamilyLinks } from '@/services/profiles';
import { useT } from '@/state/language';
import { useSession } from '@/state/session';
import type { FamilyLink, PhotoVisibility, ProfilePhoto } from '@/types/domain';

/**
 * Photos (Phase 2): add from the camera or gallery (cropped 4:5), up to 6, reorder, delete and pick the main photo,
 * plus who can see them: after an invite is accepted (default) or everyone. Optional, but a family that wants to
 * send an invite from a wedding needs one, so the other family can recognise them at the venue.
 */
export default function PhotosScreen() {
  const t = useT();
  const { session, activeProfile: p, refresh } = useSession();
  const [photos, setPhotos] = useState<ProfilePhoto[] | null>(null);
  const [links, setLinks] = useState<FamilyLink[] | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [confirmId, setConfirmId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!p) return;
    listPhotos(p.id).then(setPhotos);
    getFamilyLinks(p.id).then(setLinks);
  }, [p]);

  if (!session || !p || !photos || !links) return <ActivityIndicator color={colors.primary} style={{ marginTop: space(10) }} />;
  const canEdit = canEditProfile(session.userId, { profile: p, links });
  const visibility: PhotoVisibility = p.photoVisibility ?? 'accepted';
  const full = photos.length >= MAX_PHOTOS;

  async function run(key: string, job: () => Promise<ProfilePhoto[] | void>) {
    setBusy(key);
    setError(null);
    setConfirmId(null);
    try {
      const next = await job();
      if (next) setPhotos(next);
      await refresh();
    } catch (e) {
      setError(e instanceof Error ? t(e.message) : String(e));
    } finally {
      setBusy(null);
    }
  }

  const pick = (source: 'camera' | 'library') =>
    run(source, async () => {
      if (!session || !p) return;
      if (source === 'camera' && Platform.OS !== 'web') {
        const perm = await ImagePicker.requestCameraPermissionsAsync();
        if (!perm.granted) throw new Error('Allow camera access in your phone’s settings to take a photo.');
      }
      const options: ImagePicker.ImagePickerOptions = {
        mediaTypes: ['images'],
        allowsEditing: true,
        aspect: [4, 5],
        quality: 1,
      };
      const res =
        source === 'camera' ? await ImagePicker.launchCameraAsync(options) : await ImagePicker.launchImageLibraryAsync(options);
      if (res.canceled || !res.assets[0]) return;
      const asset = res.assets[0];
      const prepared = await preparePhoto(asset.uri, asset.width);
      return addPhoto(session.userId, p.id, prepared);
    });

  const choose = (v: PhotoVisibility) =>
    run('visibility', async () => {
      if (!session || !p) return;
      await setPhotoVisibility(session.userId, p.id, v);
    });

  return (
    <ScrollView contentContainerStyle={{ padding: space(4), gap: space(5), paddingBottom: space(10) }}>
      <View style={{ gap: space(1) }}>
        <Text style={styles.muted}>
          {t('Up to 6 photos. The first one is the main photo families see on the card.')}
        </Text>
      </View>

      {error && (
        <View style={s.error} accessibilityRole="alert">
          <Ionicons name="alert-circle-outline" size={18} color={colors.danger} />
          <Text style={[styles.body, { flex: 1, color: colors.danger }]}>{error}</Text>
        </View>
      )}

      <View style={s.grid}>
        {photos.map((ph, i) => (
          <View key={ph.id} style={s.tile}>
            <Image source={{ uri: ph.thumbUri }} style={s.image} accessibilityIgnoresInvertColors />
            {i === 0 && (
              <View style={s.mainTag}>
                <Text style={s.mainText}>{t('Main photo')}</Text>
              </View>
            )}
            {canEdit && confirmId === ph.id && (
              <View style={s.confirm}>
                <Text style={s.confirmText}>{t('Delete this photo?')}</Text>
                <Pressable
                  onPress={() => run(`del-${ph.id}`, () => removePhoto(session.userId, p.id, ph.id))}
                  accessibilityRole="button"
                  style={({ pressed }) => [s.confirmBtn, { backgroundColor: colors.danger }, pressed && { opacity: 0.8 }]}
                >
                  <Text style={s.confirmBtnText}>{t('Delete')}</Text>
                </Pressable>
                <Pressable
                  onPress={() => setConfirmId(null)}
                  accessibilityRole="button"
                  style={({ pressed }) => [s.confirmBtn, s.keepBtn, pressed && { opacity: 0.8 }]}
                >
                  <Text style={s.confirmBtnText}>{t('Keep')}</Text>
                </Pressable>
              </View>
            )}
            {canEdit && confirmId !== ph.id && (
              <View style={s.actions}>
                <IconButton
                  icon="chevron-back"
                  label={t('Move earlier')}
                  disabled={i === 0 || busy != null}
                  onPress={() => run(`move-${ph.id}`, () => movePhoto(session.userId, p.id, ph.id, -1))}
                />
                {i > 0 && (
                  <IconButton
                    icon="star-outline"
                    label={t('Make main photo')}
                    disabled={busy != null}
                    onPress={() => run(`main-${ph.id}`, () => setMainPhoto(session.userId, p.id, ph.id))}
                  />
                )}
                <IconButton
                  icon="trash-outline"
                  label={t('Delete photo')}
                  disabled={busy != null}
                  onPress={() => setConfirmId(ph.id)}
                />
                <IconButton
                  icon="chevron-forward"
                  label={t('Move later')}
                  disabled={i === photos.length - 1 || busy != null}
                  onPress={() => run(`move-${ph.id}`, () => movePhoto(session.userId, p.id, ph.id, 1))}
                />
              </View>
            )}
          </View>
        ))}
        {canEdit && !full && (
          <View style={[s.tile, s.empty]}>
            {busy === 'camera' || busy === 'library' ? (
              <ActivityIndicator color={colors.primary} />
            ) : (
              <>
                <Ionicons name="image-outline" size={28} color={colors.faint} />
                <Text style={[styles.caption, { color: colors.muted }]}>
                  {t('{n} of 6', { n: photos.length })}
                </Text>
              </>
            )}
          </View>
        )}
      </View>

      {canEdit && !full && (
        <View style={{ flexDirection: 'row', gap: space(3) }}>
          <Button
            title={t('Camera')}
            icon="camera-outline"
            variant="secondary"
            onPress={() => pick('camera')}
            disabled={busy != null}
            style={{ flex: 1 }}
          />
          <Button
            title={t('Gallery')}
            icon="images-outline"
            onPress={() => pick('library')}
            disabled={busy != null}
            style={{ flex: 1 }}
          />
        </View>
      )}

      {canEdit && (
        <Card style={{ gap: space(2) }}>
          <Text style={styles.h2}>{t('Who can see photos')}</Text>
          {(
            [
              ['accepted', 'After an invite is accepted', 'Others see your initial and “Photo after acceptance”.'],
              ['everyone', 'Everyone', 'Families who see your profile also see your photos.'],
            ] as const
          ).map(([value, label, detail]) => {
            const on = visibility === value;
            return (
              <Pressable
                key={value}
                onPress={() => choose(value)}
                disabled={busy != null}
                accessibilityRole="radio"
                accessibilityState={{ checked: on }}
                style={({ pressed }) => [s.option, on && s.optionOn, pressed && { opacity: 0.85 }]}
              >
                <Ionicons
                  name={on ? 'radio-button-on' : 'radio-button-off'}
                  size={22}
                  color={on ? colors.primary : colors.faint}
                />
                <View style={{ flex: 1, gap: 2 }}>
                  <Text style={[styles.body, { fontWeight: '700' }]}>{t(label)}</Text>
                  <Text style={[styles.caption, { color: colors.muted }]}>{t(detail)}</Text>
                </View>
              </Pressable>
            );
          })}
        </Card>
      )}
    </ScrollView>
  );
}

function IconButton({
  icon,
  label,
  onPress,
  disabled,
}: {
  icon: React.ComponentProps<typeof Ionicons>['name'];
  label: string;
  onPress: () => void;
  disabled?: boolean;
}) {
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityLabel={label}
      hitSlop={4}
      style={({ pressed }) => [s.iconBtn, disabled && { opacity: 0.35 }, pressed && { opacity: 0.7 }]}
    >
      <Ionicons name={icon} size={18} color="#fff" />
    </Pressable>
  );
}

const s = StyleSheet.create({
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: space(3) },
  tile: {
    width: '47%',
    aspectRatio: 4 / 5,
    borderRadius: radius.md,
    overflow: 'hidden',
    backgroundColor: colors.surface,
  },
  image: { width: '100%', height: '100%' },
  empty: {
    alignItems: 'center',
    justifyContent: 'center',
    gap: space(1),
    borderWidth: 1.5,
    borderStyle: 'dashed',
    borderColor: colors.border,
  },
  mainTag: {
    position: 'absolute',
    top: space(2),
    left: space(2),
    paddingHorizontal: space(2),
    height: 24,
    justifyContent: 'center',
    borderRadius: radius.pill,
    backgroundColor: 'rgba(20,10,12,0.55)',
  },
  mainText: { color: colors.gold, fontSize: 12, fontWeight: '700' },
  actions: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    flexDirection: 'row',
    justifyContent: 'space-between',
    padding: space(1.5),
    backgroundColor: 'rgba(20,10,12,0.45)',
  },
  error: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space(2),
    padding: space(3),
    borderRadius: radius.sm,
    backgroundColor: '#FBEAE8',
  },
  confirm: {
    position: 'absolute', top: 0, left: 0, right: 0, bottom: 0,
    alignItems: 'center',
    justifyContent: 'center',
    gap: space(2),
    padding: space(3),
    backgroundColor: 'rgba(20,10,12,0.72)',
  },
  confirmText: { color: '#fff', fontSize: 14, fontWeight: '700', textAlign: 'center' },
  confirmBtn: {
    alignSelf: 'stretch',
    minHeight: 44,
    borderRadius: radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  keepBtn: { borderWidth: 1, borderColor: 'rgba(255,255,255,0.7)' },
  confirmBtnText: { color: '#fff', fontSize: 14, fontWeight: '700' },
  iconBtn: { width: 36, height: 36, borderRadius: 18, alignItems: 'center', justifyContent: 'center' },
  option: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space(3),
    minHeight: 56,
    padding: space(3),
    borderRadius: radius.sm,
    borderWidth: 1,
    borderColor: colors.border,
  },
  optionOn: { borderColor: colors.primary, backgroundColor: colors.primarySoft },
});
