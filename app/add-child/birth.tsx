import { useRouter } from 'expo-router';
import React, { useState } from 'react';
import { ScrollView, Text, View } from 'react-native';
import { BirthDetailsForm } from '@/components/BirthDetailsForm';
import { Button, Card, styles } from '@/components/ui';
import { colors, space } from '@/constants/theme';
import { useT } from '@/state/language';

/**
 * Birth details for a son or daughter added from Settings. Same choice as at sign-up (does the family follow
 * astrology?), but the account is already set up, so saving goes straight to the new profile in the app.
 */
export default function AddChildBirth() {
  const router = useRouter();
  const t = useT();
  const [choice, setChoice] = useState<'horoscope' | 'dateOnly' | null>(null);

  if (choice) {
    return (
      <BirthDetailsForm mode={choice} duringOnboarding={false} onSaved={() => router.replace(choice === 'horoscope' ? '/(tabs)/profile' : '/(tabs)/matches')} />
    );
  }

  return (
    <ScrollView contentContainerStyle={{ padding: space(5), gap: space(4) }}>
      <Card style={{ gap: space(4), borderColor: colors.accent }}>
        <Text style={styles.h2}>{t('Does your family follow astrology (jathagam) for matching?')}</Text>
        <Text style={styles.muted}>{t('You can change this any time in Settings.')}</Text>
        <View style={{ gap: space(2.5) }}>
          <Button title={t('Yes')} icon="sparkles-outline" onPress={() => setChoice('horoscope')} />
          <Button title={t('No, we don’t')} variant="secondary" onPress={() => setChoice('dateOnly')} />
        </View>
      </Card>
    </ScrollView>
  );
}
