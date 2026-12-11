import { Ionicons } from '@expo/vector-icons';
import * as ImagePicker from 'expo-image-picker';
import { type Href, useLocalSearchParams, useRouter } from 'expo-router';
import React, { useEffect, useState } from 'react';
import { ActivityIndicator, Image, Platform, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Button, styles as ui } from '@/components/ui';
import { colors, radius, space } from '@/constants/theme';
import { addPhoto, listPhotos, preparePhoto } from '@/services/photos';
import { useT } from '@/state/language';
import { useSession } from '@/state/session';
import type { ProfilePhoto } from '@/types/domain';

/**
 * "Finish the profile" → this → interests (founder, 2026-12-11, from the study app's "profile incomplete without a
 * photo" screen). Asks for a photo without pressure: we'd rather families choose by talking, but most start a
 * conversation from a photo. Reassures on privacy (photos shown only after an invite is accepted, the default in
 * app/photos.tsx; screenshots blocked app-wide in app/_layout.tsx). "Add later" stays at the bottom, in a mild colour.
 * Skipped straight to interests when the profile already has a photo.
 */
export default function FinishPhotoScreen() {
  const router = useRouter();
  const { then } = useLocalSearchParams<{ then?: string }>();
  const t = useT();
  const { session, account, activeProfile: p, refresh } = useSession();
  const [photos, setPhotos] = useState<ProfilePhoto[] | null>(null);
  const [busy, setBusy] = useState<'camera' | 'library' | null>(null);
  const [error, setError] = useState<string | null>(null);

  const next = () => router.replace({ pathname: '/finish-interests', params: then ? { then } : {} } as Href);

  useEffect(() => {
    if (!p) return;
    listPhotos(p.id).then((list) => {
      if (list.length > 0) next();
      else setPhotos(list);
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [p?.id]);

  if (!session || !p || !photos) return <ActivityIndicator color={colors.primary} style={{ marginTop: space(10) }} />;

  const name = p.fullName.split(' ')[0];
  // The bride's family hears about grooms, and the other way round.
  const partner = p.gender === 'female' ? t('groom') : t('bride');
  const added = photos.length > 0;

  async function pick(source: 'camera' | 'library') {
    if (!session || !p) return;
    setBusy(source);
    setError(null);
    try {
      if (source === 'camera' && Platform.OS !== 'web') {
        const perm = await ImagePicker.requestCameraPermissionsAsync();
        if (!perm.granted) throw new Error('Allow camera access in your phone’s settings to take a photo.');
      }
      const options: ImagePicker.ImagePickerOptions = { mediaTypes: ['images'], allowsEditing: true, aspect: [4, 5], quality: 1 };
      const res =
        source === 'camera' ? await ImagePicker.launchCameraAsync(options) : await ImagePicker.launchImageLibraryAsync(options);
      if (res.canceled || !res.assets[0]) return;
      const asset = res.assets[0];
      const prepared = await preparePhoto(asset.uri, asset.width);
      setPhotos(await addPhoto(session.userId, p.id, prepared));
      await refresh();
    } catch (e) {
      setError(e instanceof Error ? t(e.message) : String(e));
    } finally {
      setBusy(null);
    }
  }

  return (
    <SafeAreaView edges={['bottom']} style={{ flex: 1, backgroundColor: colors.bg }}>
      <ScrollView contentContainerStyle={{ padding: space(5), gap: space(5), paddingBottom: space(8) }}>
        <View style={s.hero}>
          {added ? (
            <Image source={{ uri: photos[0].thumbUri }} style={s.photo} accessibilityIgnoresInvertColors />
          ) : (
            <View style={s.placeholder}>
              <Ionicons name="person" size={56} color={colors.faint} />
              <View style={s.plus}>
                <Ionicons name="camera" size={18} color="#fff" />
              </View>
            </View>
          )}
        </View>

        <View style={{ gap: space(2) }}>
          <Text style={ui.h2} accessibilityRole="header">
            {added
              ? t('Lovely, the photo is added')
              : account?.role === 'candidate'
                ? t('Your profile is almost complete. Add a photo')
                : t('{name}’s profile is almost complete. Add a photo', { name })}
          </Text>
          <Text style={ui.body}>
            {t(
              'We believe a life partner is best chosen by talking with the {partner} and their family, not by a photo. Still, most families start a conversation only after seeing one.',
              { partner },
            )}
          </Text>
        </View>

        <View style={s.promises}>
          <PrivacyPoint
            icon="lock-closed-outline"
            title={t('Private until you accept')}
            text={t('Other families can’t see your photos until you accept their invite.')}
          />
          <PrivacyPoint
            icon="phone-portrait-outline"
            title={Platform.OS === 'web' ? t('No screenshots in the phone app') : t('No screenshots')}
            text={
              // A browser can't block screenshots, so the web version doesn't claim it does.
              Platform.OS === 'web'
                ? t('Screenshots are blocked in the Kadhaipoma phone app. A web browser can’t block them.')
                : t('Kadhaipoma blocks screenshots and screen recording in the app, so photos can’t be copied from it.')
            }
          />
        </View>

        {error ? <Text style={[ui.body, { color: colors.danger }]}>{error}</Text> : null}

        {added ? (
          <View style={{ gap: space(3) }}>
            <Button title={t('Continue')} onPress={next} />
            <Pressable onPress={() => router.push('/photos')} accessibilityRole="button" style={s.later}>
              <Text style={s.laterText}>{t('Add more photos')}</Text>
            </Pressable>
          </View>
        ) : (
          <View style={{ gap: space(3) }}>
            <Button title={t('Choose from gallery')} icon="images-outline" onPress={() => pick('library')} loading={busy === 'library'} disabled={busy != null} />
            <Button
              title={t('Take a photo')}
              icon="camera-outline"
              variant="secondary"
              onPress={() => pick('camera')}
              loading={busy === 'camera'}
              disabled={busy != null}
            />
          </View>
        )}
      </ScrollView>
      {!added ? (
        <Pressable onPress={next} accessibilityRole="button" style={s.later}>
          <Text style={s.laterText}>{t('I’ll add a photo later')}</Text>
        </Pressable>
      ) : null}
    </SafeAreaView>
  );
}

function PrivacyPoint({ icon, title, text }: { icon: React.ComponentProps<typeof Ionicons>['name']; title: string; text: string }) {
  return (
    <View style={s.promise}>
      <View style={s.promiseIcon}>
        <Ionicons name={icon} size={18} color={colors.primary} />
      </View>
      <View style={{ flex: 1, gap: 2 }}>
        <Text style={[ui.body, { fontWeight: '700' }]}>{title}</Text>
        <Text style={[ui.muted, { fontSize: 14 }]}>{text}</Text>
      </View>
    </View>
  );
}

const s = StyleSheet.create({
  hero: { alignItems: 'center', paddingTop: space(2) },
  placeholder: {
    width: 128,
    height: 160,
    borderRadius: radius.lg,
    backgroundColor: colors.primarySoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  photo: { width: 128, height: 160, borderRadius: radius.lg },
  plus: {
    position: 'absolute',
    right: -8,
    bottom: -8,
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 3,
    borderColor: colors.bg,
  },
  promises: { gap: space(3), padding: space(4), borderRadius: radius.lg, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border },
  promise: { flexDirection: 'row', gap: space(3), alignItems: 'flex-start' },
  promiseIcon: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: colors.primarySoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  later: { alignItems: 'center', paddingVertical: space(4) },
  laterText: { color: colors.muted, fontSize: 14 },
});
