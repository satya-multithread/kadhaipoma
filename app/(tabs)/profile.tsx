import { useRouter } from 'expo-router';
import React, { useEffect, useState } from 'react';
import { Text, View } from 'react-native';
import { HoroscopeCard } from '@/components/HoroscopeCard';
import { MatchAvatar } from '@/components/MatchCard';
import { TabScreen } from '@/components/TabScreen';
import { Button, Card, Pill, SectionHeader, styles } from '@/components/ui';
import { colors, space } from '@/constants/theme';
import { listInterestTags, getProfileInterests } from '@/services/interests';
import { describePartnerPreference, formatHeight } from '@/services/onboardingScript';
import { getFamilyLinks, getHoroscope } from '@/services/profiles';
import { useSession } from '@/state/session';
import type { FamilyLink, Horoscope, InterestTag, Profile } from '@/types/domain';

const MARITAL: Record<Profile['maritalStatus'], string> = {
  never_married: 'Never married',
  divorced: 'Divorced',
  widowed: 'Widowed',
  awaiting_divorce: 'Awaiting divorce',
};
const EMPLOYMENT: Record<NonNullable<Profile['employmentType']>, string> = {
  private: 'Private company',
  government: 'Government',
  business: 'Own business',
  self_employed: 'Self-employed',
  not_working: 'Not working at the moment',
};
const DIET: Record<NonNullable<Profile['diet']>, string> = {
  vegetarian: 'Vegetarian',
  eggetarian: 'Eggetarian',
  non_vegetarian: 'Non-vegetarian',
  vegan: 'Vegan',
};

function ageFrom(dob: string | null) {
  if (!dob) return null;
  const [y, m, d] = dob.split('-').map(Number);
  const now = new Date();
  let age = now.getFullYear() - y;
  if (now.getMonth() + 1 < m || (now.getMonth() + 1 === m && now.getDate() < d)) age--;
  return age;
}

export default function ProfileScreen() {
  const router = useRouter();
  const { account, activeProfile: p, signOut } = useSession();
  const [horoscope, setHoroscope] = useState<Horoscope | null>(null);
  const [interests, setInterests] = useState<InterestTag[]>([]);
  const [family, setFamily] = useState<(FamilyLink & { guardianName: string })[]>([]);

  useEffect(() => {
    if (!p) return;
    getHoroscope(p.id).then(setHoroscope);
    getFamilyLinks(p.id).then(setFamily);
    Promise.all([listInterestTags(), getProfileInterests(p.id)]).then(([all, ids]) =>
      setInterests(all.filter((t) => ids.includes(t.id))),
    );
  }, [p]);

  if (!p) {
    return (
      <View style={{ flex: 1, padding: space(6), justifyContent: 'center', gap: space(4) }}>
        <Text style={styles.h2}>No profile yet</Text>
        <Button title="Sign out" variant="secondary" onPress={signOut} />
      </View>
    );
  }

  const age = ageFrom(p.dateOfBirth);
  const work = [p.profession, p.employer, p.workCity].filter(Boolean).join(' · ');
  const rows: [string, string | undefined][] = [
    ['Marital status', MARITAL[p.maritalStatus]],
    ['Height', p.heightCm ? formatHeight(p.heightCm) : undefined],
    ['City', p.city],
    ['Religion', p.religion],
    ['Community', p.community],
    ['Sub-caste', p.subCaste],
    ['Looking for', describePartnerPreference(p)],
    ['Mother tongue', p.motherTongue],
    ['Languages', p.languagesKnown.join(', ')],
    ['Education', p.education],
    ['Work', p.employmentType === 'not_working' ? EMPLOYMENT.not_working : work || undefined],
    ['Works in', p.employmentType && p.employmentType !== 'not_working' ? EMPLOYMENT[p.employmentType] : undefined],
    ['Food', p.diet ? DIET[p.diet] : undefined],
  ];

  return (
    <TabScreen
      header={
        <View style={{ flexDirection: 'row', gap: space(4), alignItems: 'center' }}>
          <MatchAvatar name={p.fullName} hasPhoto={false} size={84} />
          <View style={{ flex: 1, gap: space(1.5) }}>
            <Text style={[styles.h1, { color: colors.ivory }]}>
              {p.fullName}
              {age != null ? `, ${age}` : ''}
            </Text>
            <View style={{ flexDirection: 'row', gap: space(2), flexWrap: 'wrap' }}>
              <Pill text={p.gender === 'female' ? 'Bride' : 'Groom'} tone="gold" />
              <Pill
                text={
                  p.candidateUserId
                    ? account?.role === 'candidate'
                      ? 'Your profile'
                      : `${p.fullName.split(' ')[0]} is on the app`
                    : `Managed by family`
                }
              />
              {p.status === 'draft' && <Pill text="Draft — not visible to others yet" />}
            </View>
            {account?.role === 'family_guardian' && (
              <Text style={[styles.muted, { marginTop: space(1), color: colors.ivorySoft }]}>
                You’re signed in as {account.fullName}.
              </Text>
            )}
          </View>
        </View>
      }
    >
      <Button
        title="Edit details"
        icon="create-outline"
        variant="secondary"
        onPress={() => router.push('/edit-profile')}
      />

      <Card style={{ gap: space(2.5) }}>
        {rows
          .filter(([, v]) => v)
          .map(([label, v]) => (
            <View key={label} style={{ flexDirection: 'row', gap: space(3) }}>
              <Text style={[styles.muted, { width: 116 }]}>{label}</Text>
              <Text style={[styles.body, { flex: 1 }]}>{v}</Text>
            </View>
          ))}
      </Card>

      {interests.length > 0 && (
        <Card style={{ gap: space(2) }}>
          <Text style={styles.h2}>Interests</Text>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space(2) }}>
            {interests.map((t) => (
              <Pill key={t.id} text={t.label} />
            ))}
          </View>
        </Card>
      )}

      {horoscope && (
        <View style={{ gap: space(2) }}>
          <SectionHeader title="Horoscope" />
          <HoroscopeCard horoscope={horoscope} />
        </View>
      )}

      <SectionHeader title="Family on the app" detail={family.length ? String(family.length) : undefined} />
      <Card style={{ gap: space(3) }}>
        {family.length === 0 ? (
          <Text style={styles.muted}>No family members or well-wishers linked yet.</Text>
        ) : (
          family.map((f) => (
            <View key={f.id} style={{ gap: space(1) }}>
              <Text style={[styles.body, { fontWeight: '700' }]}>
                {f.guardianName} · {f.relationshipLabel ?? f.relationship}
              </Text>
              {f.about ? <Text style={[styles.muted, { fontStyle: 'italic' }]}>“{f.about}”</Text> : null}
            </View>
          ))
        )}
        <Button
          title="Invite family or a well-wisher"
          variant="secondary"
          onPress={() => router.push('/family/invite')}
        />
      </Card>

      <Button title="Sign out" icon="log-out-outline" variant="ghost" onPress={signOut} />
    </TabScreen>
  );
}
