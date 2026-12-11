import React, { useEffect, useState } from 'react';
import { ActivityIndicator, ScrollView, Text } from 'react-native';
import { BirthChart } from '@/components/BirthChart';
import { HoroscopeCard } from '@/components/HoroscopeCard';
import { Button, formatDate, formatTime, styles } from '@/components/ui';
import { colors, space } from '@/constants/theme';
import { continueSignUp } from '@/services/onboardingFlow';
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
      <HoroscopeCard horoscope={horoscope} motherTongue={activeProfile?.motherTongue} profileId={activeProfile?.id} />
      {/* The rasi chart on its own, in the horoscope language the switch above shows (founder, 2026-12-11). */}
      {horoscope.chart && horoscope.chart.length > 0 && <BirthChart chart={horoscope.chart} rasiOnly />}
      <Text style={styles.muted}>
        {t('Next, a few more details so other families know the basics. It takes about three minutes.')}
      </Text>
      <Button
        title={t('Continue')}
        loading={opening}
        onPress={async () => {
          if (!session) return;
          setOpening(true);
          continueSignUp();
          await setOnboardingStep(session.userId, 'done');
          await refresh(); // the root gate now moves to the main app
        }}
      />
    </ScrollView>
  );
}
