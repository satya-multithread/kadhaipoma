import React, { useState } from 'react';
import { Text } from 'react-native';
import { DateTimeField } from '@/components/DateTimeField';
import { FormScroll } from '@/components/FormScroll';
import { PlaceField } from '@/components/PlaceField';
import { Button, Card, styles } from '@/components/ui';
import { colors, space } from '@/constants/theme';
import { generateHoroscope } from '@/services/horoscope';
import { placeLabel } from '@/services/places';
import { continueSignUp } from '@/services/onboardingFlow';
import { saveBirthAndHoroscope, skipHoroscope } from '@/services/profiles';
import { useLanguage } from '@/state/language';
import { useSession } from '@/state/session';
import type { Place } from '@/types/domain';
import { birthDetailsSchema } from '@/types/schemas';

interface BirthDetailsFormProps {
  /**
   * 'horoscope': date, time and place, then the horoscope is generated.
   * 'dateOnly': "No, we don’t" (follow astrology) at sign-up; only the date of birth (for age), horoscope matching off.
   */
  mode: 'horoscope' | 'dateOnly';
  /** True at sign-up (moves onboarding on); false when adding birth details later from Settings or Profile. */
  duringOnboarding: boolean;
  /** Called after saving. */
  onSaved: () => void;
  /**
   * Sign-up: the details are only collected here and handed on for the review (app/(onboarding)/birth.tsx), which
   * saves them and generates the horoscope. Nothing is saved by the form itself.
   */
  onReview?: (details: EnteredBirth) => void;
  /** What they entered before, when they come back from the review to change it. */
  initial?: EnteredBirth;
}

/** Birth details as entered, before they're saved. */
export interface EnteredBirth {
  birthDate: string;
  birthTime: string;
  place: Place | null;
}

/** Structured entry for the fields that must be exact (never free chat). */
export function BirthDetailsForm({ mode, duringOnboarding, onSaved, onReview, initial }: BirthDetailsFormProps) {
  const { session, account, activeProfile, refresh } = useSession();
  const { t, lang } = useLanguage();
  // Someone who skipped the horoscope at sign-up already gave the date of birth.
  const [birthDate, setBirthDate] = useState(initial?.birthDate || activeProfile?.dateOfBirth || '');
  const [birthTime, setBirthTime] = useState(initial?.birthTime ?? '');
  const [place, setPlace] = useState<Place | null>(initial?.place ?? null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const forSelf = account?.role === 'candidate';
  const name = activeProfile?.fullName.split(' ')[0];
  const dateOnly = mode === 'dateOnly';

  async function submit() {
    if (!session || !activeProfile) return;
    if (dateOnly) {
      if (!birthDate) return setError(t('Please add the date of birth'));
      if (onReview) return onReview({ birthDate, birthTime: '', place: null });
      setError(null);
      setLoading(true);
      try {
        if (duringOnboarding) continueSignUp();
        await skipHoroscope(session.userId, activeProfile.id, birthDate);
        await refresh(); // the root gate now moves to the main app
        onSaved();
      } catch (e) {
        setError(e instanceof Error ? e.message : String(e));
      } finally {
        setLoading(false);
      }
      return;
    }
    // Sign-up: time and place only matter for the horoscope, so a family that doesn't follow astrology leaves them
    // blank and carries on with the date (founder, 2026-12-11). Half of the pair can't make a horoscope.
    if (onReview && !birthTime && !place) {
      if (!birthDate) return setError(t('Please add the date of birth'));
      setError(null);
      return onReview({ birthDate, birthTime: '', place: null });
    }
    if (onReview && (!birthTime || !place)) {
      return setError(t('For the horoscope, add both the time and the place of birth. Or leave both blank.'));
    }
    const parsed = birthDetailsSchema.safeParse({
      birthDate,
      birthTime,
      birthPlace: place ? placeLabel(place) : '',
      birthLatitude: place?.latitude,
      birthLongitude: place?.longitude,
      birthTimezone: place?.timezone,
    });
    if (!parsed.success) return setError(t(parsed.error.issues[0]?.message ?? 'Please complete all three fields'));
    setError(null);
    if (onReview) return onReview({ birthDate, birthTime, place });
    setLoading(true);
    try {
      const horoscope = await generateHoroscope(parsed.data, {
        profileId: activeProfile.id,
        language: lang,
        name: activeProfile.fullName,
        gender: activeProfile.gender,
      });
      await saveBirthAndHoroscope(session.userId, activeProfile.id, parsed.data, horoscope, duringOnboarding);
      await refresh();
      onSaved();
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
          title={dateOnly || onReview ? t('Continue') : t('Generate horoscope')}
          onPress={submit}
          loading={loading}
          disabled={dateOnly || onReview ? !birthDate : !birthDate || !birthTime || !place}
        />
      }
    >
      <Text style={styles.h2}>
        {dateOnly
          ? forSelf || !name
            ? t('Your date of birth')
            : t('{name}’s date of birth', { name })
          : forSelf || !name
            ? t('Your birth details')
            : t('{name}’s birth details', { name })}
      </Text>
      <Text style={[styles.muted, { marginTop: space(1), marginBottom: space(5) }]}>
        {dateOnly
          ? t('Families see the age, not the date.')
          : onReview
            ? t('Time and place are needed only for the horoscope (jathagam). If your family doesn’t follow astrology, leave them blank.')
            : t('We use these to generate the horoscope (jathagam). No need to upload a scanned copy.')}
      </Text>

      <Card>
        <DateTimeField
          label={t('Date of birth')}
          mode="date"
          value={birthDate}
          onChange={setBirthDate}
          maximumDate={new Date()}
          minimumDate={new Date(1940, 0, 1)}
        />
        {!dateOnly && (
          <>
            <DateTimeField label={t('Time of birth')} mode="time" value={birthTime} onChange={setBirthTime} />
            <PlaceField label={t('Place of birth')} value={place} onChange={setPlace} />
          </>
        )}
      </Card>

      {!dateOnly && (
        <Text style={[styles.muted, { marginVertical: space(4), fontSize: 13 }]}>
          {t('🔒 Other families see only the horoscope summary. The exact birth time stays private to your family.')}
        </Text>
      )}
      {error ? <Text style={{ color: colors.primary, marginVertical: space(3) }}>{error}</Text> : null}
    </FormScroll>
  );
}
