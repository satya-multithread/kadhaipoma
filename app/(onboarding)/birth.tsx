import { useRouter } from 'expo-router';
import React, { useState } from 'react';
import { ScrollView, Text, View } from 'react-native';
import { BirthDetailsForm, type EnteredBirth } from '@/components/BirthDetailsForm';
import { type ReviewRow, SignUpReview } from '@/components/SignUpReview';
import { Button, Card, formatDate, formatTime, styles } from '@/components/ui';
import { colors, space } from '@/constants/theme';
import { generateHoroscope } from '@/services/horoscope';
import { continueSignUp, profileForAtSignUp } from '@/services/onboardingFlow';
import { profileForLabel } from '@/services/onboardingScript';
import { placeLabel } from '@/services/places';
import { saveBirthAndHoroscope, skipHoroscope } from '@/services/profiles';
import { useLanguage } from '@/state/language';
import { useSession } from '@/state/session';
import { birthDetailsSchema } from '@/types/schemas';

/**
 * Birth details at sign-up. First, once: does the family follow astrology (jathagam) for matching? Not every family
 * believes in it (founder, 2026-12-07). Yes → date, time and place; No → only the date of birth (for age).
 * Then one review of every answer so far (founder, 2026-12-11), each with a pencil, before the horoscope and chart
 * are made: "Generate my horoscope", or the quiet tick box to carry on without it (astrology off, as "No" does).
 * Either can be changed later in Settings.
 */
export default function BirthDetailsScreen() {
  const router = useRouter();
  const { t, lang } = useLanguage();
  const { session, account, activeProfile, refresh } = useSession();
  const [choice, setChoice] = useState<'horoscope' | 'dateOnly' | null>(null);
  const [entered, setEntered] = useState<EnteredBirth | null>(null);
  const [reviewing, setReviewing] = useState(false);
  const [skipAstrology, setSkipAstrology] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (choice && reviewing && entered && activeProfile) {
    const withHoroscope = choice === 'horoscope';
    const editBirth = () => setReviewing(false);
    const editAnswer = (id: string) => router.push({ pathname: '/basics', params: { edit: id } });
    const pf = profileForAtSignUp() ?? (account?.role === 'candidate' ? 'self' : undefined);
    const rows: ReviewRow[] = [
      ...(pf ? [{ key: 'profileFor', label: t('Who it’s for'), value: t(profileForLabel(pf)) }] : []),
      { key: 'fullName', label: t('Name'), value: activeProfile.fullName, onEdit: () => editAnswer('fullName') },
      { key: 'gender', label: t('Gender'), value: t(activeProfile.gender === 'female' ? 'Female' : 'Male') },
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
            language: lang,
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

  if (choice) {
    return (
      <BirthDetailsForm
        // A new form each time it opens from the review, filled with what they entered.
        key={entered ? 'edit' : 'new'}
        mode={choice}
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
