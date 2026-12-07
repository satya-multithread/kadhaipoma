import { useRouter } from 'expo-router';
import React, { useState } from 'react';
import { ScrollView, Text, View } from 'react-native';
import { BirthDetailsForm } from '@/components/BirthDetailsForm';
import { Button, Card, styles } from '@/components/ui';
import { colors, space } from '@/constants/theme';
import { useT } from '@/state/language';

/**
 * Birth details at sign-up. First, once: does the family follow astrology (jathagam) for matching? Not every family
 * believes in it (founder, 2026-12-07). Yes → date, time and place, then the horoscope. No → only the date of
 * birth (for age), horoscope matching off, straight to matches. Either can be changed later in Settings.
 */
export default function BirthDetailsScreen() {
  const router = useRouter();
  const t = useT();
  const [choice, setChoice] = useState<'horoscope' | 'dateOnly' | null>(null);

  if (choice) {
    return (
      <BirthDetailsForm
        mode={choice}
        duringOnboarding
        onSaved={() => {
          if (choice === 'horoscope') router.replace('/horoscope');
          // dateOnly: onboarding is done, so the root gate moves to the main app by itself.
        }}
      />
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
