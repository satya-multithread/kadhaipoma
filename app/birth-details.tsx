import { useRouter } from 'expo-router';
import React from 'react';
import { BirthDetailsForm } from '@/components/BirthDetailsForm';

/**
 * Birth details after sign-up: for a profile that skipped the horoscope and later switched horoscope matching on
 * in Settings (or tapped "Add birth details" on the Profile tab).
 */
export default function AddBirthDetailsScreen() {
  const router = useRouter();
  return <BirthDetailsForm mode="horoscope" duringOnboarding={false} onSaved={() => router.back()} />;
}
