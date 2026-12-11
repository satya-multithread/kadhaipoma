import { useRouter } from 'expo-router';
import React, { useState } from 'react';
import { BirthDetailsForm, type EnteredBirth } from '@/components/BirthDetailsForm';
import { type ReviewRow, SignUpReview } from '@/components/SignUpReview';
import { formatDate, formatTime } from '@/components/ui';
import { generateHoroscope } from '@/services/horoscope';
import { continueSignUp, profileForAtSignUp } from '@/services/onboardingFlow';
import { profileForLabel } from '@/services/onboardingScript';
import { placeLabel } from '@/services/places';
import { saveBirthAndHoroscope, skipHoroscope } from '@/services/profiles';
import { useHoroscopeLanguage, useLanguage } from '@/state/language';
import { useSession } from '@/state/session';
import { birthDetailsSchema } from '@/types/schemas';

/**
 * Birth details at sign-up: the date of birth, and the time and place for the horoscope (left blank by families who
 * don't follow astrology). Then one review of every answer so far (founder, 2026-12-11), each with a pencil, before
 * the horoscope and chart are made: "Generate my horoscope", with a quiet tick box to carry on without it. That tick
 * box is the only place sign-up asks about astrology. Either choice can be changed later in Settings.
 */
export default function BirthDetailsScreen() {
  const router = useRouter();
  const { t } = useLanguage();
  // The horoscope and its PDF come in the horoscope language: Tamil unless they switched it to English.
  const { lang: horoscopeLang } = useHoroscopeLanguage();
  const { session, account, activeProfile, refresh } = useSession();
  const [entered, setEntered] = useState<EnteredBirth | null>(null);
  const [reviewing, setReviewing] = useState(false);
  const [skipAstrology, setSkipAstrology] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (reviewing && entered && activeProfile) {
    const withHoroscope = !!entered.birthTime && !!entered.place;
    const editBirth = () => setReviewing(false);
    const editAnswer = (id: string) => router.push({ pathname: '/basics', params: { edit: id } });
    const pf = profileForAtSignUp() ?? (account?.role === 'candidate' ? 'self' : undefined);
    // Gender was its own question only for "Myself" and "A relative"; son, daughter, brother and sister say it.
    const genderAsked = pf === 'self' || pf === 'relative';
    const rows: ReviewRow[] = [
      ...(pf ? [{ key: 'profileFor', label: t('Who it’s for'), value: t(profileForLabel(pf)) }] : []),
      { key: 'fullName', label: t('Name'), value: activeProfile.fullName, onEdit: () => editAnswer('fullName') },
      {
        key: 'gender',
        label: t('Gender'),
        value: t(activeProfile.gender === 'female' ? 'Female' : 'Male'),
        onEdit: genderAsked ? () => editAnswer('gender') : undefined,
      },
      ...(activeProfile.religion
        ? [{ key: 'religion', label: t('Religion'), value: t(activeProfile.religion), onEdit: () => editAnswer('religion') }]
        : []),
      ...(activeProfile.motherTongue
        ? [
            {
              key: 'motherTongue',
              label: t('Mother tongue'),
              value: t(activeProfile.motherTongue),
              onEdit: () => editAnswer('motherTongue'),
            },
          ]
        : []),
      { key: 'birthDate', label: t('Date of birth'), value: formatDate(entered.birthDate), onEdit: editBirth },
      ...(withHoroscope && entered.birthTime
        ? [{ key: 'birthTime', label: t('Time of birth'), value: formatTime(entered.birthTime), onEdit: editBirth }]
        : []),
      ...(withHoroscope && entered.place
        ? [{ key: 'place', label: t('Place of birth'), value: placeLabel(entered.place), onEdit: editBirth }]
        : []),
    ];

    async function confirm() {
      if (!session || !activeProfile || !entered) return;
      setSaving(true);
      setError(null);
      try {
        if (withHoroscope && !skipAstrology) {
          const parsed = birthDetailsSchema.safeParse({
            birthDate: entered.birthDate,
            birthTime: entered.birthTime,
            birthPlace: entered.place ? placeLabel(entered.place) : '',
            birthLatitude: entered.place?.latitude,
            birthLongitude: entered.place?.longitude,
            birthTimezone: entered.place?.timezone,
          });
          if (!parsed.success) {
            setReviewing(false);
            return;
          }
          const horoscope = await generateHoroscope(parsed.data, {
            profileId: activeProfile.id,
            language: horoscopeLang,
            name: activeProfile.fullName,
            gender: activeProfile.gender,
          });
          await saveBirthAndHoroscope(session.userId, activeProfile.id, parsed.data, horoscope, true);
          await refresh();
          router.replace('/horoscope');
          return;
        }
        // No horoscope: the date of birth (for age), astrology off ("Horoscope not a priority"), sign-up carries on.
        continueSignUp();
        await skipHoroscope(session.userId, activeProfile.id, entered.birthDate);
        await refresh(); // the root gate now moves to the main app
      } catch (e) {
        setError(e instanceof Error ? e.message : String(e));
      } finally {
        setSaving(false);
      }
    }

    return (
      <SignUpReview
        rows={rows}
        withHoroscope={withHoroscope}
        skipAstrology={skipAstrology}
        onSkipAstrology={setSkipAstrology}
        onConfirm={confirm}
        loading={saving}
        error={error}
      />
    );
  }

  return (
    <BirthDetailsForm
      // A new form each time it opens from the review, filled with what they entered.
      key={entered ? 'edit' : 'new'}
      mode="horoscope"
      duringOnboarding
      initial={entered ?? undefined}
      onReview={(d) => {
        setEntered(d);
        setReviewing(true);
      }}
      onSaved={() => undefined}
    />
  );
}
