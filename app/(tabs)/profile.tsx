import { Ionicons } from '@expo/vector-icons';
import { type Href, useRouter } from 'expo-router';
import React, { useEffect, useState } from 'react';
import { Image, Pressable, Text, View } from 'react-native';
import { BirthChart } from '@/components/BirthChart';
import { CompletenessCard } from '@/components/CompletenessCard';
import { HoroscopeCard } from '@/components/HoroscopeCard';
import { ReportPurchaseSheet } from '@/components/ReportPurchaseSheet';
import { SavedReports } from '@/components/SavedReports';
import { MatchAvatar } from '@/components/MatchCard';
import { TabScreen } from '@/components/TabScreen';
import { Button, Card, IconButton, Pill, SectionHeader, styles, InfoRow } from '@/components/ui';
import { colors, radius, space } from '@/constants/theme';
import { listInterestTags, getProfileInterests } from '@/services/interests';
import { describeFamily, describePartnerPreference, describeSiblings, formatHeight, describeFamilyHome, describePlace } from '@/services/onboardingScript';
import { canEditProfile, usesAstrology } from '@/services/permissions';
import { ENGINE_ON } from '@/services/horoscope';
import { getFamilyLinks, getHoroscope, hasFullDetails } from '@/services/profiles';
import { getFullReport, listSavedReports } from '@/services/reports';
import { useLanguage } from '@/state/language';
import { useSession } from '@/state/session';
import { NameWithBadge } from '@/components/VerifiedBadge';
import type { FamilyLink, Horoscope, InterestTag, Profile, SavedReport } from '@/types/domain';

const MARITAL: Record<NonNullable<Profile['maritalStatus']>, string> = {
  never_married: 'Never married',
  divorced: 'Divorced',
  widowed: 'Widowed',
  awaiting_divorce: 'Awaiting divorce',
};
const EMPLOYMENT: Record<NonNullable<Profile['employmentType']>, string> = {
  private: 'Private company',
  government: 'Government / Public sector',
  defence: 'Defence / Civil services',
  business: 'Business / Self-employed',
  self_employed: 'Self-employed',
  not_working: 'Not working',
  student: 'Student',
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
  const { account, session, activeProfile: p, signOut } = useSession();
  const { lang, t } = useLanguage();
  const [horoscope, setHoroscope] = useState<Horoscope | null>(null);
  const [interests, setInterests] = useState<InterestTag[]>([]);
  const [family, setFamily] = useState<(FamilyLink & { guardianName: string })[]>([]);
  const [reportOpen, setReportOpen] = useState(false);
  const [reports, setReports] = useState<SavedReport[]>([]);

  useEffect(() => {
    if (!p) return;
    getHoroscope(p.id).then(setHoroscope);
    getFamilyLinks(p.id).then(setFamily);
    listSavedReports(p.id).then(setReports);
    Promise.all([listInterestTags(), getProfileInterests(p.id)]).then(([all, ids]) =>
      setInterests(all.filter((t) => ids.includes(t.id))),
    );
  }, [p]);

  if (!p) {
    return (
      <View style={{ flex: 1, padding: space(6), justifyContent: 'center', gap: space(4) }}>
        <Text style={styles.h2}>{t('No profile yet')}</Text>
        <Button title={t('Sign out')} variant="secondary" onPress={signOut} />
      </View>
    );
  }

  // "View my profile": the profile as another family sees it (app/profile/[id].tsx with preview=1).
  const viewAsOthers = () => router.push({ pathname: '/profile/[id]', params: { id: p.id, preview: '1' } });
  // Friends and well-wishers view and recommend only: no editing or inviting (services/permissions.ts).
  const canChange = session ? canEditProfile(session.userId, { profile: p, links: family }) : false;
  const astrology = usesAstrology(p);
  const age = ageFrom(p.dateOfBirth);
  const work = [p.profession, p.employer, p.workCity].filter(Boolean).join(' · ');
  const rows: [string, string | undefined][] = [
    ['Marital status', p.maritalStatus ? t(MARITAL[p.maritalStatus]) : undefined],
    ['Height', p.heightCm ? formatHeight(p.heightCm) : undefined],
    ['Lives in', describePlace(p) ?? p.city],
    ['Religion', p.religion ? t(p.religion) : undefined],
    ['Community', p.community],
    ['Sub-caste', p.subCaste],
    ['Looking for', p.partnerReligion ? describePartnerPreference(p, lang) : undefined],
    ['Mother tongue', p.motherTongue ? t(p.motherTongue) : undefined],
    ['Languages', p.languagesKnown.map((l) => t(l)).join(', ')],
    ['Education', p.education && p.educationLevel && p.education !== p.educationLevel ? `${p.education} (${t(p.educationLevel)})` : p.education ? t(p.education) : undefined],
    ['Work', p.employmentType === 'not_working' || p.employmentType === 'student' ? t(EMPLOYMENT[p.employmentType]) : work || undefined],
    ['Works in', p.employmentType && p.employmentType !== 'not_working' && p.employmentType !== 'student' ? t(EMPLOYMENT[p.employmentType]) : undefined],
    ['Food', p.diet ? t(DIET[p.diet]) : undefined],
    ['Siblings', describeSiblings(p.siblings, lang)],
    ['Father', p.familyDetails?.fatherOccupation],
    ['Mother', p.familyDetails?.motherOccupation],
    ['Family', describeFamily(p.familyDetails, t)],
    ['Native place', p.familyDetails?.nativePlace],
    ['Family lives in', describeFamilyHome(p.familyDetails, t)],
    [
      p.income?.period === 'monthly' ? 'Monthly salary' : 'Annual income',
      p.income ? `${t(p.income.range)} · 🔒 ${t('only for families whose invite is accepted')}` : undefined,
    ],
  ];

  return (
    <TabScreen
      right={
        <IconButton icon="settings-outline" label={t('Settings')} onPress={() => router.push('/settings')} />
      }
      header={
        <View style={{ flexDirection: 'row', gap: space(4), alignItems: 'center' }}>
          <MatchAvatar name={p.fullName} hasPhoto={false} size={84} photoUri={p.photos?.[0]?.thumbUri} />
          <View style={{ flex: 1, gap: space(1.5) }}>
            <NameWithBadge
              verified={!!p.verifiedAt}
              style={styles.h1}
              badgeSize={18}
              numberOfLines={2}
            >
              {p.fullName}
              {age != null ? `, ${age}` : ''}
            </NameWithBadge>
            <View style={{ flexDirection: 'row', gap: space(2), flexWrap: 'wrap' }}>
              <Pill text={t(p.gender === 'female' ? 'Bride' : 'Groom')} tone="primary" />
              <Pill
                text={
                  p.candidateUserId
                    ? account?.role === 'candidate'
                      ? t('Your profile')
                      : t('{name} is on the app', { name: p.fullName.split(' ')[0] })
                    : t('Managed by family')
                }
              />
              {p.status === 'draft' && <Pill text={t('Draft: not visible to others yet')} />}
            </View>
            {account?.role === 'family_guardian' && (
              <Text style={[styles.muted, { marginTop: space(1), fontSize: 14 }]}>
                {t('You’re signed in as {name}.', { name: account.fullName })}
              </Text>
            )}
          </View>
        </View>
      }
    >
      {canChange && !hasFullDetails(p) ? (
        <Button title={t('Finish the profile')} icon="create-outline" onPress={() => router.push('/finish-profile')} />
      ) : canChange ? (
        <View style={{ flexDirection: 'row', gap: space(3) }}>
          <View style={{ flex: 1 }}>
            <Button title={t('Edit details')} icon="create-outline" variant="secondary" onPress={() => router.push('/edit-profile')} />
          </View>
          <View style={{ flex: 1 }}>
            <Button title={t('View my profile')} icon="eye-outline" variant="secondary" onPress={viewAsOthers} />
          </View>
        </View>
      ) : (
        <Card>
          <Text style={styles.muted}>
            {t('As a friend or well-wisher you can look through matches and tap the heart on the ones you’d recommend. The family edits the profile and sends invites.')}
          </Text>
        </Card>
      )}

      {canChange && <CompletenessCard profile={p} self={p.candidateUserId === session?.userId} />}

      {p.about ? (
        <Card>
          <Text style={styles.body}>{p.about}</Text>
        </Card>
      ) : null}

      {canChange && (
        <Card style={{ gap: space(3) }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
            <Text style={styles.h2}>{t('Photos')}</Text>
            <Text style={[styles.caption, { color: colors.muted }]}>
              {t((p.photoVisibility ?? 'accepted') === 'everyone' ? 'Everyone can see' : 'After an invite is accepted')}
            </Text>
          </View>
          {(p.photos?.length ?? 0) > 0 ? (
            <View style={{ flexDirection: 'row', gap: space(2) }}>
              {(p.photos ?? []).slice(0, 4).map((ph) => (
                <Image key={ph.id} source={{ uri: ph.thumbUri }} style={{ width: 64, height: 80, borderRadius: radius.sm }} />
              ))}
            </View>
          ) : (
            <Text style={styles.muted}>{t('No photos yet. Photos are optional, but families like to see who they’re talking to.')}</Text>
          )}
          <Button
            title={t((p.photos?.length ?? 0) > 0 ? 'Manage photos' : 'Add photos')}
            icon="images-outline"
            variant="secondary"
            onPress={() => router.push('/photos')}
          />
        </Card>
      )}

      <Card style={{ gap: space(2.5) }}>
        {rows
          .filter(([, v]) => v)
          .map(([label, v]) => (
            <InfoRow key={label} label={t(label)} value={v as string} />
          ))}
      </Card>

      {canChange && (
        <Card style={{ gap: 0 }}>
          {(
            [
              ['/edit/about', 'chatbox-ellipses-outline', 'About', !!p.about],
              ['/edit/family', 'people-outline', 'Family details', !!p.familyDetails && Object.values(p.familyDetails).some(Boolean)],
              ['/edit/partner', 'heart-outline', 'Partner preferences', !!p.partnerPrefs],
              ['/edit/contact', 'call-outline', 'Contact details', !!p.hasContact],
            ] as const
          ).map(([href, icon, label, filled], i) => (
            <Pressable
              key={href}
              onPress={() => router.push(href as Href)}
              accessibilityRole="button"
              style={({ pressed }) => [
                { flexDirection: 'row', alignItems: 'center', gap: space(3), minHeight: 52 },
                i > 0 && { borderTopWidth: 1, borderTopColor: colors.border },
                pressed && { opacity: 0.7 },
              ]}
            >
              <Ionicons name={icon} size={20} color={colors.primary} />
              <Text style={[styles.body, { flex: 1, fontWeight: '600' }]}>{t(label)}</Text>
              <Text style={[styles.caption, { color: filled ? colors.success : colors.muted }]}>
                {t(filled ? 'Added' : 'Optional')}
              </Text>
              <Ionicons name="chevron-forward" size={18} color={colors.faint} />
            </Pressable>
          ))}
        </Card>
      )}

      {interests.length > 0 && (
        <Card style={{ gap: space(2) }}>
          <Text style={styles.h2}>{t('Interests')}</Text>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space(2) }}>
            {interests.map((t) => (
              <Pill key={t.id} text={t.label} />
            ))}
          </View>
        </Card>
      )}

      {astrology && !horoscope && canChange && (
        <Button
          title={t('Add birth details for the horoscope')}
          icon="sparkles-outline"
          variant="secondary"
          onPress={() => router.push('/birth-details')}
        />
      )}

      {astrology && horoscope && (
        <View style={{ gap: space(2) }}>
          <SectionHeader title={t('Horoscope')} />
          <HoroscopeCard horoscope={horoscope} motherTongue={p.motherTongue} profileId={p.id} />
          {horoscope.chart && (
            <Card style={{ gap: space(3) }}>
              <Text style={styles.h2}>{t('Birth chart (jathagam)')}</Text>
              <BirthChart chart={horoscope.chart} />
            </Card>
          )}
          {ENGINE_ON && (
            <Button
              title={t('Detailed horoscope report')}
              icon="download-outline"
              variant="secondary"
              onPress={() => setReportOpen(true)}
            />
          )}
          <SavedReports reports={reports} />
          <ReportPurchaseSheet
            product="full_report"
            visible={reportOpen}
            onClose={() => setReportOpen(false)}
            forWhom={p.fullName}
            makeReport={(language, receipt) => getFullReport(p, language, receipt)}
            onMade={() => listSavedReports(p.id).then(setReports)}
          />
        </View>
      )}

      <SectionHeader title={t('Family on the app')} detail={family.length ? String(family.length) : undefined} />
      <Card style={{ gap: space(3) }}>
        {family.length === 0 ? (
          <Text style={styles.muted}>{t('No family members or well-wishers linked yet.')}</Text>
        ) : (
          family.map((f) => (
            <View key={f.id} style={{ gap: space(1) }}>
              <Text style={[styles.body, { fontWeight: '700' }]}>
                {f.guardianName} · {t(f.relationshipLabel ?? f.relationship)}
              </Text>
              {f.about ? <Text style={[styles.muted, { fontStyle: 'italic' }]}>“{f.about}”</Text> : null}
            </View>
          ))
        )}
        {canChange && (
          <Button
            title={t('Invite family or a well-wisher')}
            variant="secondary"
            onPress={() => router.push('/family/invite')}
          />
        )}
      </Card>

    </TabScreen>
  );
}
