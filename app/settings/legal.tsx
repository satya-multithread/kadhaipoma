import { Stack, useLocalSearchParams } from 'expo-router';
import React from 'react';
import { ScrollView } from 'react-native';
import { EmptyState } from '@/components/ui';
import { space } from '@/constants/theme';
import { useT } from '@/state/language';

/** Privacy policy and Terms: placeholders until the founder's legal text is ready. */
export default function LegalScreen() {
  const t = useT();
  const { page } = useLocalSearchParams<{ page?: string }>();
  const title = page === 'terms' ? t('Terms') : t('Privacy policy');
  return (
    <ScrollView contentContainerStyle={{ padding: space(4) }}>
      <Stack.Screen options={{ title }} />
      <EmptyState
        icon="document-text-outline"
        title={t('Coming soon')}
        text={t('This page will be ready before launch.')}
      />
    </ScrollView>
  );
}
