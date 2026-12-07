import React, { useEffect, useState } from 'react';
import { ActivityIndicator, ScrollView, Text } from 'react-native';
import { HoroscopeCard } from '@/components/HoroscopeCard';
import { Button, formatDate, formatTime, styles } from '@/components/ui';
import { colors, space } from '@/constants/theme';
import { getBirthDetails, getHoroscope, setOnboardingStep } from '@/services/profiles';
import { formatCoordinates, formatTimezone } from '@/services/places';
import { useSession } from '@/state/session';
import type { BirthDetails, Horoscope } from '@/types/domain';
import { useT } from '@/state/language';

export default function HoroscopeScreen() {
  const { session, activeProfile, refresh } = useSession();
  const [opening, setOpening] = useState(false);
  const t = useT();
  const [horoscope, setHoroscope] = useState<Horoscope | null>(null);
  const [birth, setBirth] = useState<BirthDetails | null>(null);

  useEffect(() => {
    if (!activeProfile) return;
    getHoroscope(activeProfile.id).then(setHoroscope);
    getBirthDetails(activeProfile.id).then(setBirth);
  }, [activeProfile]);

  if (!horoscope || !birth) return <ActivityIndicator color={colors.primary} style={{ marginTop: space(10) }} />;

  return (
    <ScrollView contentContainerStyle={{ padding: space(5), gap: space(4) }}>
      <Text style={styles.h2}>{t('Horoscope generated 🪔')}</Text>
      <Text style={styles.muted}>
        {activeProfile?.fullName} · born {formatDate(birth.birthDate)} at {formatTime(birth.birthTime)}, {birth.birthPlace}
      </Text>
      <Text style={[styles.muted, { fontSize: 13 }]}>
        {formatCoordinates(birth.birthLatitude, birth.birthLongitude)} · {formatTimezone(birth.birthTimezone)}
      </Text>
      <HoroscopeCard horoscope={horoscope} />
      <Text style={styles.muted}>
        {t('That’s all you need to start. Look through matches now; we’ll ask the rest of the details when you’re ready to send an invite.')}
      </Text>
      <Button
        title={t('See matches')}
        loading={opening}
        onPress={async () => {
          if (!session) return;
          setOpening(true);
          await setOnboardingStep(session.userId, 'done');
          await refresh(); // the root gate now moves to the main app
        }}
      />
    </ScrollView>
  );
}
