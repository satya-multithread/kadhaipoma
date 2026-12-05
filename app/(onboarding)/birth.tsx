import { FormScroll } from '@/components/FormScroll';
import { useRouter } from 'expo-router';
import React, { useState } from 'react';
import { Text } from 'react-native';
import { DateTimeField } from '@/components/DateTimeField';
import { PlaceField } from '@/components/PlaceField';
import { Button, Card, styles } from '@/components/ui';
import { colors, space } from '@/constants/theme';
import { generateHoroscope } from '@/services/horoscope';
import { placeLabel } from '@/services/places';
import type { Place } from '@/types/domain';
import { saveBirthAndHoroscope } from '@/services/profiles';
import { useSession } from '@/state/session';
import { birthDetailsSchema } from '@/types/schemas';

/** Structured entry for the fields that must be exact (never free chat). */
export default function BirthDetailsScreen() {
  const router = useRouter();
  const { session, account, activeProfile, refresh } = useSession();
  const [birthDate, setBirthDate] = useState('');
  const [birthTime, setBirthTime] = useState('');
  const [place, setPlace] = useState<Place | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const forSelf = account?.role === 'candidate';
  const name = activeProfile?.fullName.split(' ')[0];

  async function submit() {
    if (!session || !activeProfile) return;
    const parsed = birthDetailsSchema.safeParse({
      birthDate,
      birthTime,
      birthPlace: place ? placeLabel(place) : '',
      birthLatitude: place?.latitude,
      birthLongitude: place?.longitude,
      birthTimezone: place?.timezone,
    });
    if (!parsed.success) return setError(parsed.error.issues[0]?.message ?? 'Please complete all three fields');
    setError(null);
    setLoading(true);
    try {
      const horoscope = await generateHoroscope(parsed.data);
      await saveBirthAndHoroscope(session.userId, activeProfile.id, parsed.data, horoscope);
      await refresh();
      router.replace('/horoscope');
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setLoading(false);
    }
  }

  return (
    <FormScroll
      contentContainerStyle={{ padding: space(5) }}
      footer={
        <Button
          title="Generate horoscope"
          onPress={submit}
          loading={loading}
          disabled={!birthDate || !birthTime || !place}
        />
      }
    >
      <Text style={styles.h2}>{forSelf || !name ? 'Your birth details' : `${name}’s birth details`}</Text>
      <Text style={[styles.muted, { marginTop: space(1), marginBottom: space(5) }]}>
        We use these to generate the horoscope (jathagam) — no need to upload a scanned copy.
      </Text>

      <Card>
        <DateTimeField
          label="Date of birth"
          mode="date"
          value={birthDate}
          onChange={setBirthDate}
          maximumDate={new Date()}
          minimumDate={new Date(1940, 0, 1)}
        />
        <DateTimeField label="Time of birth" mode="time" value={birthTime} onChange={setBirthTime} />
        <PlaceField label="Place of birth" value={place} onChange={setPlace} />
      </Card>

      <Text style={[styles.muted, { marginVertical: space(4), fontSize: 12 }]}>
        🔒 Other families see only the horoscope summary. The exact birth time stays private to your family.
      </Text>
      {error ? <Text style={{ color: colors.primary, marginBottom: space(3) }}>{error}</Text> : null}
    </FormScroll>
  );
}
