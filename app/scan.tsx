import * as ImagePicker from 'expo-image-picker';
import { FormScroll } from '@/components/FormScroll';
import { useRouter } from 'expo-router';
import React, { useState } from 'react';
import { Alert, Image, Platform, ScrollView, Text, View } from 'react-native';
import { DateTimeField } from '@/components/DateTimeField';
import { Button, Card, Field, Pill, styles } from '@/components/ui';
import { USE_MOCKS } from '@/services/config';
import { geocodeVenue, parseInvitation } from '@/services/invitation';
import { hasFullDetails } from '@/services/profiles';
import { useSession } from '@/state/session';
import { eventKey, useStore } from '@/state/store';
import { colors, radius, space } from '@/constants/theme';
import type { InvitationExtraction } from '@/types/domain';

type Phase = 'pick' | 'reading' | 'review' | 'saving';

export default function ScanScreen() {
  const router = useRouter();
  const { activeProfile } = useSession();
  const { state, dispatch } = useStore();
  const [phase, setPhase] = useState<Phase>('pick');
  const [imageUri, setImageUri] = useState<string | null>(null);
  const [data, setData] = useState<InvitationExtraction | null>(null);

  async function pick(source: 'camera' | 'library') {
    try {
      if (source === 'camera') {
        const perm = await ImagePicker.requestCameraPermissionsAsync();
        if (!perm.granted)
          return Alert.alert('Camera access needed', 'Allow camera access to scan a printed invitation.');
      }
      const opts: ImagePicker.ImagePickerOptions = {
        mediaTypes: ['images'],
        quality: 0.8,
      };
      const res =
        source === 'camera'
          ? await ImagePicker.launchCameraAsync(opts)
          : await ImagePicker.launchImageLibraryAsync(opts);
      if (res.canceled || !res.assets[0]) return;
      await read(res.assets[0].uri);
    } catch (e) {
      Alert.alert('Couldn’t open the image', e instanceof Error ? e.message : String(e));
    }
  }

  async function read(uri: string | null) {
    setImageUri(uri);
    setPhase('reading');
    try {
      setData(await parseInvitation(uri ?? 'demo://invitation'));
      setPhase('review');
    } catch (e) {
      setPhase('pick');
      Alert.alert('Couldn’t read the invitation', e instanceof Error ? e.message : String(e));
    }
  }

  async function confirm() {
    if (!data) return;
    setPhase('saving');
    try {
      const coords = await geocodeVenue(data.venueName, data.venueAddress);
      const existing = state.events.find((e) => eventKey(e) === eventKey(data));
      const id = existing?.id ?? `evt-${Date.now()}`;
      if (!existing) {
        dispatch({
          type: 'addEvent',
          event: { id, ...data, coords, visibleToOthers: false },
        });
      }
      reset();
      router.replace({ pathname: '/event/[id]', params: { id } });
    } catch (e) {
      setPhase('review');
      Alert.alert('Couldn’t add the wedding', e instanceof Error ? e.message : String(e));
    }
  }

  function reset() {
    setPhase('pick');
    setData(null);
    setImageUri(null);
  }

  const set = (k: keyof InvitationExtraction) => (v: string) => setData((d) => (d ? { ...d, [k]: v } : d));

  // Other families at the wedding will see the profile, so it needs the basics first (state/finishFirst.ts).
  if (activeProfile && !hasFullDetails(activeProfile)) {
    return (
      <View style={{ padding: space(5), gap: space(4) }}>
        <Text style={styles.body}>
          Families at the wedding will see this profile, so finish it first. It takes about three minutes.
        </Text>
        <Button
          title="Finish the profile"
          onPress={() => router.replace({ pathname: '/finish-profile', params: { then: '/scan' } })}
        />
      </View>
    );
  }

  if (phase === 'pick' || phase === 'reading') {
    return (
      <ScrollView contentContainerStyle={{ padding: space(5), gap: space(4) }}>
        <Text style={styles.h2}>Scan a wedding invitation</Text>
        <Text style={styles.muted}>
          Take a photo of the printed card, or pick a digital invite (WhatsApp image or screenshot). We’ll read the
          couple’s names, venue, date and time for you.
        </Text>

        <View
          style={{
            height: 200,
            borderRadius: radius.md,
            borderWidth: 2,
            borderStyle: 'dashed',
            borderColor: colors.accent,
            alignItems: 'center',
            justifyContent: 'center',
            backgroundColor: '#FFFCF6',
            overflow: 'hidden',
          }}
        >
          {imageUri ? (
            <Image source={{ uri: imageUri }} style={{ width: '100%', height: '100%' }} resizeMode="cover" />
          ) : (
            <Text style={{ fontSize: 54 }}>💌</Text>
          )}
          {phase === 'reading' && (
            <View
              style={{
                position: 'absolute',
                backgroundColor: 'rgba(255,255,255,0.9)',
                padding: space(3),
                borderRadius: radius.sm,
              }}
            >
              <Text style={[styles.body, { fontWeight: '700' }]}>Reading invitation…</Text>
            </View>
          )}
        </View>

        <Button
          title="📷  Scan printed card"
          onPress={() => pick('camera')}
          disabled={phase === 'reading' || Platform.OS === 'web'}
        />
        <Button
          title="🖼️  Choose digital invite"
          variant="secondary"
          onPress={() => pick('library')}
          disabled={phase === 'reading'}
        />
        {USE_MOCKS && (
          <Button
            title="Try with a sample invitation"
            variant="ghost"
            onPress={() => read(null)}
            disabled={phase === 'reading'}
          />
        )}
      </ScrollView>
    );
  }

  if (!data) return null;
  return (
    <FormScroll
      contentContainerStyle={{ padding: space(5), gap: space(4) }}
      footer={<Button title="Add wedding" onPress={confirm} loading={phase === 'saving'} />}
    >
      <View
        style={{
          flexDirection: 'row',
          justifyContent: 'space-between',
          alignItems: 'center',
        }}
      >
        <Text style={styles.h2}>Check the details</Text>
        <Pill text={`${Math.round(data.confidence * 100)}% sure`} tone={data.confidence > 0.75 ? 'green' : 'gold'} />
      </View>
      <Text style={styles.muted}>We read this from the invitation. Fix anything that looks off.</Text>

      <Card>
        <Field label="Bride" value={data.brideName} onChangeText={set('brideName')} />
        <Field label="Groom" value={data.groomName} onChangeText={set('groomName')} />
        <Field label="Venue" value={data.venueName} onChangeText={set('venueName')} />
        <Field label="Venue address" value={data.venueAddress} onChangeText={set('venueAddress')} multiline />
        <DateTimeField label="Date" mode="date" value={data.date} onChange={set('date')} initial={new Date()} />
        <DateTimeField label="Muhurtham / start time" mode="time" value={data.time} onChange={set('time')} />
      </Card>

      <Text style={[styles.muted, { fontSize: 13 }]}>
        🔒 The invitation image isn’t shown to anyone. Only guests who scan the same invitation join this wedding.
      </Text>
      <Button title="Start over" variant="ghost" onPress={reset} />
    </FormScroll>
  );
}
