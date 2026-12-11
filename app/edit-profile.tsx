import { FormScroll } from '@/components/FormScroll';
import { useRouter } from 'expo-router';
import React, { useState } from 'react';
import { Alert, Text } from 'react-native';
import { ChoiceChips, type ChipOption } from '@/components/ChoiceChips';
import { Button, Card, Field, styles } from '@/components/ui';
import { CountStepper } from '@/components/CountStepper';
import { useLanguage } from '@/state/language';
import { space } from '@/constants/theme';
import {
  DIET,
  EDUCATION_LEVELS,
  EMPLOYMENT,
  INCOME_LATER,
  MONTHLY_INCOME,
  ANNUAL_INCOME,
  SECTORS,
  YEARLY_INCOME,
  LANGUAGES,
  MARITAL,
  describeSiblings,
  formatHeight,
  parseHeight,
  partnerCasteLabels,
  partnerReligionLabels,
  splitCastes,
} from '@/services/onboardingScript';
import { SERVED_RELIGIONS } from '@/services/community';
import { updateProfile } from '@/services/profiles';
import { useSession } from '@/state/session';
import type { Diet, EmploymentType, MaritalStatus, PartnerCaste, PartnerReligion, Profile, Siblings } from '@/types/domain';
import { type ProfileEdit, profileEditSchema } from '@/types/schemas';

const fromRecord = <K extends string>(r: Record<K, string>): ChipOption[] =>
  (Object.keys(r) as K[]).map((k) => ({ value: k, label: r[k] }));
const fromList = (xs: string[]): ChipOption[] => xs.map((x) => ({ value: x, label: x }));

/** Height as typed, e.g. "5′6″", shown back without the centimetres. */
const heightText = (cm?: number) => (cm ? formatHeight(cm).split(' ')[0] : '');

interface Draft extends Omit<ProfileEdit, 'heightCm' | 'partnerCastes' | 'income'> {
  height: string;
  /** The income band picked, or INCOME_LATER. */
  incomeRange: string;
  /** The other castes they're open to, typed with commas. */
  partnerCastesText: string;
}

function draftFrom(p: Profile): Draft {
  return {
    fullName: p.fullName,
    maritalStatus: p.maritalStatus ?? 'never_married',
    height: heightText(p.heightCm),
    city: p.city ?? '',
    religion: p.religion ?? '',
    community: p.community ?? '',
    subCaste: p.subCaste ?? '',
    partnerReligion: p.partnerReligion ?? 'any',
    partnerCaste: p.partnerCaste ?? 'any',
    partnerCastesText: (p.partnerCastes ?? []).join(', '),
    motherTongue: p.motherTongue ?? '',
    languagesKnown: p.languagesKnown,
    education: p.education ?? '',
    employmentType: p.employmentType ?? 'private',
    profession: p.profession ?? '',
    employer: p.employer ?? '',
    workCity: p.workCity ?? '',
    diet: p.diet ?? 'vegetarian',
    educationLevel: p.educationLevel ?? '',
    incomeRange: p.income?.range ?? INCOME_LATER,
    siblings: p.siblings,
  };
}

const NO_SIBLINGS: Siblings = { elderBrothers: 0, youngerBrothers: 0, elderSisters: 0, youngerSisters: 0 };
const SIBLING_ROWS: { key: keyof Siblings; label: string }[] = [
  { key: 'elderBrothers', label: 'Elder brothers' },
  { key: 'youngerBrothers', label: 'Younger brothers' },
  { key: 'elderSisters', label: 'Elder sisters' },
  { key: 'youngerSisters', label: 'Younger sisters' },
];

/**
 * Yearly bands for everyone (founder, 2026-12-11). A band saved from the older monthly/yearly lists stays on offer
 * so editing other fields doesn't drop it.
 */
function incomeBands(saved?: string): string[] {
  const legacy = saved && (MONTHLY_INCOME.includes(saved) || YEARLY_INCOME.includes(saved)) ? [saved] : [];
  return [...legacy, ...ANNUAL_INCOME];
}

/** "Edit details": change what was entered during sign-up. Open to the bride/groom and their linked family. */
export default function EditProfileScreen() {
  const router = useRouter();
  const { session, activeProfile, refresh } = useSession();
  const [draft, setDraft] = useState<Draft | null>(activeProfile ? draftFrom(activeProfile) : null);
  const [saving, setSaving] = useState(false);
  const { t, lang } = useLanguage();

  if (!activeProfile || !draft || !session) return null;
  const d = draft;
  const set = <K extends keyof Draft>(k: K, v: Draft[K]) => setDraft({ ...d, [k]: v });
  const self = activeProfile.candidateUserId === session.userId;
  const first = activeProfile.fullName.split(' ')[0];
  const working = d.employmentType !== 'not_working' && d.employmentType !== 'student';
  const caste = (d.community ?? '').trim();

  async function save() {
    const { height, partnerCastesText, incomeRange, ...rest } = d;
    const bands = incomeBands(activeProfile?.income?.range);
    const parsed = profileEditSchema.safeParse({
      ...rest,
      income: bands.includes(incomeRange)
        ? { period: MONTHLY_INCOME.includes(incomeRange) ? 'monthly' : 'yearly', range: incomeRange }
        : undefined,
      heightCm: parseHeight(height) ?? 0,
      partnerCastes: splitCastes(partnerCastesText).filter((c) => c.toLowerCase() !== caste.toLowerCase()),
    });
    if (!parsed.success) {
      Alert.alert('Please check', parsed.error.issues[0]?.message ?? 'Some details are missing.');
      return;
    }
    setSaving(true);
    try {
      await updateProfile(session!.userId, activeProfile!.id, parsed.data);
      await refresh();
      router.back();
    } catch (e) {
      Alert.alert('Couldn’t save', e instanceof Error ? e.message : String(e));
    } finally {
      setSaving(false);
    }
  }

  return (
    <FormScroll
      contentContainerStyle={{ padding: space(4), gap: space(4) }}
      footer={<Button title="Save changes" onPress={save} loading={saving} />}
    >
      <Text style={styles.muted}>
        {self ? 'Change anything you entered when you signed up.' : `Change anything entered for ${first} at sign-up.`}{' '}
        Birth details and horoscope stay as they are.
      </Text>

      <Card>
        <Text style={[styles.h2, { marginBottom: space(3) }]}>Basics</Text>
        <Field label="Full name" value={d.fullName} onChangeText={(v) => set('fullName', v)} />
        <ChoiceChips
          label="Marital status"
          options={fromRecord(MARITAL)}
          selected={[d.maritalStatus]}
          onToggle={(v) => set('maritalStatus', v as MaritalStatus)}
        />
        <Field label="Height" value={d.height} onChangeText={(v) => set('height', v)} hint={'Like 5′6″ or 168 cm'} />
        <Field label="City they live in" value={d.city} onChangeText={(v) => set('city', v)} />
      </Card>

      <Card>
        <Text style={[styles.h2, { marginBottom: space(3) }]}>Background</Text>
        <ChoiceChips
          label="Religion"
          // Only the religions we serve (services/community.ts); the server refuses any other.
          options={fromList(SERVED_RELIGIONS)}
          selected={[d.religion]}
          onToggle={(v) => set('religion', v)}
        />
        <Field label="Community / caste (optional)" value={d.community} onChangeText={(v) => set('community', v)} />
        {caste ? (
          <Field label="Sub-caste (optional)" value={d.subCaste ?? ''} onChangeText={(v) => set('subCaste', v)} />
        ) : null}
        <ChoiceChips
          label="Mother tongue"
          options={fromList(LANGUAGES)}
          selected={[d.motherTongue]}
          onToggle={(v) => set('motherTongue', v)}
        />
        <ChoiceChips
          label="Languages known"
          options={fromList(LANGUAGES)}
          selected={d.languagesKnown}
          onToggle={(v) =>
            set(
              'languagesKnown',
              d.languagesKnown.includes(v) ? d.languagesKnown.filter((x) => x !== v) : [...d.languagesKnown, v],
            )
          }
        />
        <ChoiceChips
          label="Food"
          options={fromRecord(DIET)}
          selected={[d.diet]}
          onToggle={(v) => set('diet', v as Diet)}
        />
      </Card>

      <Card style={{ gap: space(1) }}>
        <Text style={[styles.h2, { marginBottom: space(1) }]}>{t('Siblings')}</Text>
        <Text style={[styles.muted, { marginBottom: space(2) }]}>
          {describeSiblings(d.siblings, lang) ?? t('Not added yet')}
        </Text>
        {SIBLING_ROWS.map((r) => (
          <CountStepper
            key={r.key}
            label={t(r.label)}
            value={d.siblings?.[r.key] ?? 0}
            onChange={(n) => set('siblings', { ...NO_SIBLINGS, ...d.siblings, [r.key]: n })}
          />
        ))}
      </Card>

      <Card>
        <Text style={[styles.h2, { marginBottom: space(1) }]}>Looking for</Text>
        <Text style={[styles.muted, { marginBottom: space(3) }]}>
          Matches are shown only from the religion and castes chosen here.
        </Text>
        {SERVED_RELIGIONS.length > 1 ? (
          <ChoiceChips
            label="Religion"
            options={fromRecord(partnerReligionLabels(d.religion))}
            selected={[d.partnerReligion]}
            onToggle={(v) => set('partnerReligion', v as PartnerReligion)}
          />
        ) : null}
        {caste ? (
          <>
            <ChoiceChips
              label="Caste"
              options={fromRecord(partnerCasteLabels(caste))}
              selected={[d.partnerCaste]}
              onToggle={(v) => set('partnerCaste', v as PartnerCaste)}
            />
            {d.partnerCaste === 'chosen' && (
              <Field
                label={`Castes besides ${caste}`}
                value={d.partnerCastesText}
                onChangeText={(v) => set('partnerCastesText', v)}
                hint="Separate them with commas, like Pillai, Chettiar"
              />
            )}
          </>
        ) : null}
      </Card>

      <Card>
        <Text style={[styles.h2, { marginBottom: space(3) }]}>Education & work</Text>
        <ChoiceChips
          label="Highest education"
          options={fromList(EDUCATION_LEVELS)}
          selected={d.educationLevel ? [d.educationLevel] : []}
          onToggle={(v) => set('educationLevel', v)}
        />
        <Field label="Degree or course" value={d.education} onChangeText={(v) => set('education', v)} />
        <ChoiceChips
          label="Works in"
          options={[...SECTORS, ...(d.employmentType === 'self_employed' ? (['self_employed'] as const) : [])].map((k) => ({
            value: k,
            label: t(EMPLOYMENT[k]),
          }))}
          selected={[d.employmentType]}
          onToggle={(v) => set('employmentType', v as EmploymentType)}
        />
        {working && (
          <>
            <Field
              label="Company / department / business"
              value={d.employer}
              onChangeText={(v) => set('employer', v)}
            />
            <Field label="Role" value={d.profession} onChangeText={(v) => set('profession', v)} />
            <Field label="Work city" value={d.workCity} onChangeText={(v) => set('workCity', v)} />
            <ChoiceChips
              label="Annual income (private: only a family whose invite is accepted sees it)"
              options={fromList([...incomeBands(activeProfile.income?.range), INCOME_LATER])}
              selected={[incomeBands(activeProfile.income?.range).includes(d.incomeRange) ? d.incomeRange : INCOME_LATER]}
              onToggle={(v) => set('incomeRange', v)}
            />
          </>
        )}
      </Card>
      <Button title="Cancel" variant="ghost" onPress={() => router.back()} />
    </FormScroll>
  );
}
