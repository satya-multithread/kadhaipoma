import { Ionicons } from '@expo/vector-icons';
import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import React, { useEffect, useState } from 'react';
import { Platform, Switch, Text, TextInput, View } from 'react-native';
import { ChoiceChips, type ChipOption } from '@/components/ChoiceChips';
import { FormScroll } from '@/components/FormScroll';
import { RangeStepper } from '@/components/RangeStepper';
import { Button, Card, Field, styles } from '@/components/ui';
import { colors, space } from '@/constants/theme';
import {
  DIET,
  EDUCATION_LEVELS,
  FAMILY_TYPE,
  FAMILY_VALUES,
  MARITAL,
  formatHeight,
  splitCastes,
} from '@/services/onboardingScript';
import { getOwnContact, saveContact } from '@/services/contacts';
import { saveAbout, saveFamilyDetails, savePartnerPrefs } from '@/services/profiles';
import { useLanguage } from '@/state/language';
import { useSession } from '@/state/session';
import type {
  ContactRelation,
  Diet,
  FamilyDetails,
  FamilyType,
  FamilyValues,
  MaritalStatus,
  PartnerPrefs,
  PrefKey,
  Profile,
} from '@/types/domain';
import { ABOUT_MAX } from '@/types/schemas';

type Section = 'about' | 'family' | 'partner' | 'contact';
const TITLES: Record<Section, string> = {
  about: 'About',
  family: 'Family details',
  partner: 'Partner preferences',
  contact: 'Contact details',
};

/**
 * The optional parts of "Complete your profile": About, Family details and Partner preferences. Each saves on its
 * own; nothing here is required. Career extras (company, work city, education level) are in Edit details.
 */
export default function EditSectionScreen() {
  const { section } = useLocalSearchParams<{ section: string }>();
  const { activeProfile: p, session } = useSession();
  const { t } = useLanguage();
  if (!p || !session) return null;
  const s: Section | null =
    section === 'about' || section === 'family' || section === 'partner' || section === 'contact' ? section : null;
  if (!s) return <Text style={[styles.muted, { padding: space(5) }]}>{t('Nothing to edit here.')}</Text>;
  return (
    <>
      <Stack.Screen options={{ title: t(TITLES[s]) }} />
      {s === 'about' && <AboutForm p={p} userId={session.userId} />}
      {s === 'family' && <FamilyForm p={p} userId={session.userId} />}
      {s === 'partner' && <PartnerForm p={p} userId={session.userId} />}
      {s === 'contact' && <ContactForm p={p} userId={session.userId} />}
    </>
  );
}

interface FormProps {
  p: Profile;
  userId: string;
}

/** Saves, refreshes the session's copy of the profile and goes back; shows the error inline if it fails. */
function useSave() {
  const router = useRouter();
  const { refresh } = useSession();
  const { t } = useLanguage();
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  async function save(job: () => Promise<unknown>) {
    setSaving(true);
    setError(null);
    try {
      await job();
      await refresh();
      router.back();
    } catch (e) {
      const issue = (e as { issues?: { message: string }[] }).issues?.[0]?.message;
      setError(t(issue ?? (e instanceof Error ? e.message : String(e))));
      setSaving(false);
    }
  }
  return { save, saving, error };
}

function ErrorLine({ text }: { text: string | null }) {
  if (!text) return null;
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: space(1.5) }} accessibilityRole="alert">
      <Ionicons name="alert-circle" size={16} color={colors.danger} />
      <Text style={{ flex: 1, color: colors.danger, fontSize: 14, fontWeight: '600' }}>{text}</Text>
    </View>
  );
}

// ───────────── About ─────────────

function AboutForm({ p, userId }: FormProps) {
  const { t } = useLanguage();
  const { save, saving, error } = useSave();
  const [text, setText] = useState(p.about ?? '');
  const self = p.candidateUserId === userId;
  const first = p.fullName.split(' ')[0];
  return (
    <FormScroll
      contentContainerStyle={{ padding: space(4), gap: space(4) }}
      footer={<Button title={t('Save')} onPress={() => save(() => saveAbout(userId, p.id, text))} loading={saving} />}
    >
      <Text style={styles.muted}>
        {self
          ? t('A few lines in your own words: what you’re like, what matters to you.')
          : t('A few lines about {name}: what {name} is like, what matters to the family.', { name: first })}
      </Text>
      <Card>
        <Text style={styles.label}>{self ? t('About you') : t('About {name}', { name: first })}</Text>
        <TextInput
          value={text}
          onChangeText={setText}
          multiline
          maxLength={ABOUT_MAX}
          placeholder={t('e.g. I’m an architect in Chennai. Weekends are for Carnatic music and my family.')}
          placeholderTextColor={colors.faint}
          style={[styles.input, { minHeight: 120, textAlignVertical: 'top' }]}
        />
        <Text style={styles.hint}>
          {t('Other families see this on the profile.')} {text.length}/{ABOUT_MAX}
        </Text>
      </Card>
      <ErrorLine text={error} />
    </FormScroll>
  );
}

// ───────────── Family details ─────────────

function FamilyForm({ p, userId }: FormProps) {
  const { t } = useLanguage();
  const { save, saving, error } = useSave();
  const [d, setD] = useState<FamilyDetails>(p.familyDetails ?? {});
  const set = <K extends keyof FamilyDetails>(k: K, v: FamilyDetails[K]) => setD({ ...d, [k]: v });
  const chips = <K extends string>(r: Record<K, string>): ChipOption[] =>
    (Object.keys(r) as K[]).map((k) => ({ value: k, label: t(r[k]) }));
  return (
    <FormScroll
      contentContainerStyle={{ padding: space(4), gap: space(4) }}
      footer={
        <Button title={t('Save')} onPress={() => save(() => saveFamilyDetails(userId, p.id, d))} loading={saving} />
      }
    >
      <Text style={styles.muted}>{t('Everything here is optional. Other families see what you fill in.')}</Text>
      <Card>
        <Field
          label={t('Father’s occupation')}
          value={d.fatherOccupation ?? ''}
          onChangeText={(v) => set('fatherOccupation', v)}
          placeholder={t('e.g. Retired bank manager')}
        />
        <Field
          label={t('Mother’s occupation')}
          value={d.motherOccupation ?? ''}
          onChangeText={(v) => set('motherOccupation', v)}
          placeholder={t('e.g. Homemaker')}
        />
        <ChoiceChips
          label={t('Family type')}
          options={chips(FAMILY_TYPE)}
          selected={d.familyType ? [d.familyType] : []}
          onToggle={(v) => set('familyType', d.familyType === v ? undefined : (v as FamilyType))}
        />
        <ChoiceChips
          label={t('Family values')}
          options={chips(FAMILY_VALUES)}
          selected={d.familyValues ? [d.familyValues] : []}
          onToggle={(v) => set('familyValues', d.familyValues === v ? undefined : (v as FamilyValues))}
        />
        <Field
          label={t('Native place')}
          value={d.nativePlace ?? ''}
          onChangeText={(v) => set('nativePlace', v)}
          placeholder={t('e.g. Kumbakonam')}
        />
      </Card>
      <Text style={styles.hint}>{t('Brothers and sisters are in Edit details.')}</Text>
      <ErrorLine text={error} />
    </FormScroll>
  );
}

// ───────────── Partner preferences ─────────────

const IN = 2.54;
const toInches = (cm: number) => Math.round(cm / IN);
const toCm = (inches: number) => Math.round(inches * IN);
const heightText = (inches: number) => formatHeight(toCm(inches)).split(' ')[0];

function PartnerForm({ p, userId }: FormProps) {
  const { t } = useLanguage();
  const { save, saving, error } = useSave();
  const init = p.partnerPrefs;
  const [age, setAge] = useState<[number, number] | null>(
    init?.ageMin != null && init.ageMax != null ? [init.ageMin, init.ageMax] : null,
  );
  const [height, setHeight] = useState<[number, number] | null>(
    init?.heightMinCm != null && init.heightMaxCm != null
      ? [toInches(init.heightMinCm), toInches(init.heightMaxCm)]
      : null,
  );
  const [educationMin, setEducationMin] = useState<string | undefined>(init?.educationMin);
  const [marital, setMarital] = useState<MaritalStatus[]>(init?.maritalStatus ?? []);
  const [locations, setLocations] = useState((init?.locations ?? []).join(', '));
  const [diet, setDiet] = useState<Diet[]>(init?.diet ?? []);
  const [must, setMust] = useState<PrefKey[]>(init?.mustHave ?? []);

  // A sensible first range: brides usually look a little older, grooms a little younger.
  const myAge = p.dateOfBirth ? new Date().getFullYear() - Number(p.dateOfBirth.slice(0, 4)) : 27;
  const ageStart: [number, number] = p.gender === 'female' ? [myAge, myAge + 5] : [Math.max(18, myAge - 5), myAge];
  const heightStart: [number, number] = p.gender === 'female' ? [64, 72] : [58, 66];

  const toggle = <T extends string>(list: T[], v: T) => (list.includes(v) ? list.filter((x) => x !== v) : [...list, v]);
  const has: Record<PrefKey, boolean> = {
    age: !!age,
    height: !!height,
    education: !!educationMin,
    maritalStatus: marital.length > 0,
    location: splitCastes(locations).length > 0,
    diet: diet.length > 0,
  };

  function prefs(): PartnerPrefs {
    return {
      ageMin: age?.[0],
      ageMax: age?.[1],
      heightMinCm: height ? toCm(height[0]) : undefined,
      heightMaxCm: height ? toCm(height[1]) : undefined,
      educationMin,
      maritalStatus: marital,
      locations: splitCastes(locations),
      diet,
      mustHave: must.filter((k) => has[k]),
    };
  }

  const mustHave = (k: PrefKey) => {
    const on = must.includes(k) && has[k];
    return (
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: space(3), minHeight: 44 }}>
        <View style={{ flex: 1 }}>
          <Text style={[styles.body, { fontWeight: '600' }]}>{t('Must-have')}</Text>
          <Text style={[styles.caption, { color: colors.muted }]}>
            {has[k] ? t('Only show matches that fit this') : t('Choose something above first')}
          </Text>
        </View>
        <Switch
          value={on}
          disabled={!has[k]}
          onValueChange={() => setMust(toggle(must, k))}
          trackColor={{ true: colors.primary, false: colors.border }}
          thumbColor="#fff"
          {...(Platform.OS === 'web' ? ({ activeThumbColor: '#fff' } as object) : {})}
          accessibilityLabel={t('Must-have')}
        />
      </View>
    );
  };

  const fromRecord = <K extends string>(r: Record<K, string>): ChipOption[] =>
    (Object.keys(r) as K[]).map((k) => ({ value: k, label: t(r[k]) }));

  return (
    <FormScroll
      contentContainerStyle={{ padding: space(4), gap: space(4) }}
      footer={
        <Button
          title={t('Save')}
          onPress={() => save(() => savePartnerPrefs(userId, p.id, prefs()))}
          loading={saving}
        />
      }
    >
      <Text style={styles.muted}>
        {t(
          'Preferences help sort your matches. Mark one as a must-have to see only matches that fit it; families whose must-haves you don’t fit won’t see you either. Religion and caste stay in Edit details.',
        )}
      </Text>

      <Card style={{ gap: space(2) }}>
        <RangeStepper
          label={t('Age')}
          value={age}
          onChange={setAge}
          min={18}
          max={60}
          start={ageStart}
          anyText={t('Any age')}
        />
        {mustHave('age')}
      </Card>

      <Card style={{ gap: space(2) }}>
        <RangeStepper
          label={t('Height')}
          value={height}
          onChange={setHeight}
          min={54}
          max={80}
          start={heightStart}
          format={heightText}
          anyText={t('Any height')}
        />
        {mustHave('height')}
      </Card>

      <Card style={{ gap: space(1) }}>
        <ChoiceChips
          label={t('Education: at least')}
          options={EDUCATION_LEVELS.map((l) => ({ value: l, label: t(l) }))}
          selected={educationMin ? [educationMin] : []}
          onToggle={(v) => setEducationMin(educationMin === v ? undefined : v)}
        />
        {mustHave('education')}
      </Card>

      <Card style={{ gap: space(1) }}>
        <ChoiceChips
          label={t('Marital status')}
          options={fromRecord(MARITAL)}
          selected={marital}
          onToggle={(v) => setMarital(toggle(marital, v as MaritalStatus))}
        />
        {mustHave('maritalStatus')}
      </Card>

      <Card style={{ gap: space(1) }}>
        <Field
          label={t('Where they live')}
          value={locations}
          onChangeText={setLocations}
          placeholder={t('e.g. Chennai, Bengaluru')}
          hint={t('Cities, separated with commas. Leave empty for anywhere.')}
        />
        {mustHave('location')}
      </Card>

      <Card style={{ gap: space(1) }}>
        <ChoiceChips
          label={t('Food')}
          options={fromRecord(DIET)}
          selected={diet}
          onToggle={(v) => setDiet(toggle(diet, v as Diet))}
        />
        {mustHave('diet')}
      </Card>
      <ErrorLine text={error} />
    </FormScroll>
  );
}

const CONTACT_RELATIONS: { value: ContactRelation; label: string }[] = [
  { value: 'self', label: 'The bride/groom' },
  { value: 'father', label: 'Father' },
  { value: 'mother', label: 'Mother' },
  { value: 'sibling', label: 'Brother / Sister' },
  { value: 'relative', label: 'Relative' },
];

/**
 * Contact details: who another family should call or write to. Shown to them only after an invite between the
 * two families is accepted; never on the profile others browse.
 */
function ContactForm({ p, userId }: FormProps) {
  const { t } = useLanguage();
  const { save, saving, error } = useSave();
  const [loaded, setLoaded] = useState(false);
  const [personName, setPersonName] = useState('');
  const [relation, setRelation] = useState<ContactRelation | null>(null);
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');

  useEffect(() => {
    getOwnContact(userId, p.id).then((c) => {
      if (c) {
        setPersonName(c.personName);
        setRelation(c.relation);
        setPhone(c.phone ?? '');
        setEmail(c.email ?? '');
      }
      setLoaded(true);
    });
  }, [userId, p.id]);

  if (!loaded) return null;
  const empty = !personName.trim() && !phone.trim() && !email.trim();

  return (
    <FormScroll
      contentContainerStyle={{ padding: space(5), gap: space(4) }}
      footer={
        <View style={{ gap: space(2) }}>
          <ErrorLine text={error} />
          <Button
            title={t('Save')}
            loading={saving}
            onPress={() =>
              save(() =>
                saveContact(
                  userId,
                  p.id,
                  empty
                    ? null
                    : {
                        personName,
                        relation: relation ?? 'self',
                        phone: phone.replace(/\D/g, '').slice(-10) || undefined,
                        email: email.trim() || undefined,
                      },
                ),
              )
            }
          />
        </View>
      }
    >
      <View style={{ flexDirection: 'row', gap: space(2), alignItems: 'flex-start' }}>
        <Ionicons name="lock-closed-outline" size={16} color={colors.muted} style={{ marginTop: 2 }} />
        <Text style={[styles.muted, { flex: 1 }]}>
          {t('Only a family whose invite is accepted sees these. Nobody else, before or after.')}
        </Text>
      </View>
      <Card>
        <Field
          label={t('Who should they ask for?')}
          value={personName}
          onChangeText={setPersonName}
          placeholder={t('e.g. Lakshmi Sundaram')}
        />
        <ChoiceChips
          label={t('Who are they to {name}?', { name: p.fullName.split(' ')[0] })}
          options={CONTACT_RELATIONS.map((o) => ({
            ...o,
            label:
              o.value === 'self'
                ? t(p.gender === 'female' ? '{name} (the bride)' : '{name} (the groom)', {
                    name: p.fullName.split(' ')[0],
                  })
                : t(o.label),
          }))}
          selected={relation ? [relation] : []}
          onToggle={(v) => setRelation(v as ContactRelation)}
        />
        <Field
          label={t('Mobile number')}
          value={phone}
          onChangeText={setPhone}
          placeholder="98765 43210"
          keyboardType="phone-pad"
        />
        <Field
          label={t('Email (optional)')}
          value={email}
          onChangeText={setEmail}
          placeholder="name@example.com"
          keyboardType="email-address"
          autoCapitalize="none"
        />
        <Text style={styles.hint}>{t('A mobile number or an email is enough.')}</Text>
      </Card>
    </FormScroll>
  );
}
