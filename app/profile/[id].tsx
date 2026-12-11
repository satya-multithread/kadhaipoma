import { Ionicons } from '@expo/vector-icons';
import { Stack, useLocalSearchParams } from 'expo-router';
import { AstroIcon } from '@/components/AstroIcon';
import { type AstroKind, findSign } from '@/constants/astro';
import React, { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Image, ScrollView, type ScrollViewInstance, Text, View } from 'react-native';
import { HeartButton } from '@/components/HeartButton';
import { InvitePanel } from '@/components/InvitePanel';
import { ParentContact } from '@/components/ParentContact';
import { MatchAvatar, reasonText } from '@/components/MatchCard';
import { BirthChart } from '@/components/BirthChart';
import { ReportPurchaseSheet } from '@/components/ReportPurchaseSheet';
import { SavedReports } from '@/components/SavedReports';
import { Button, Card, Pill, styles, InfoRow } from '@/components/ui';
import { colors, radius, space } from '@/constants/theme';
import { getMatch, previewAsOthers } from '@/services/discovery';
import { NameWithBadge } from '@/components/VerifiedBadge';
import { getHoroscope } from '@/services/profiles';
import { ENGINE_ON, formatPorutham } from '@/services/horoscope';
import { canMakePoruthamReport, getPoruthamReport, listSavedReports, viewProfileChart } from '@/services/reports';
import { describeFamily, describeSiblings, formatHeight, describeFamilyHome, describePlace } from '@/services/onboardingScript';
import { useSession } from '@/state/session';
import { usesAstrology } from '@/services/permissions';
import { useShortlist } from '@/state/shortlist';
import { useHoroscopeLanguage, useLanguage } from '@/state/language';
import { HoroscopeLanguageSwitch } from '@/components/HoroscopeLanguageSwitch';
import type { ChartPlacement, MatchProfile, SavedReport } from '@/types/domain';

const MARITAL: Record<MatchProfile['maritalStatus'], string> = {
  never_married: 'Never married',
  divorced: 'Divorced',
  widowed: 'Widowed',
  awaiting_divorce: 'Awaiting divorce',
};
const STRIP_H = 250;
/** Width for a photo shown at the strip's height in its own proportions (old photos without a size: 4:5). */
function photoWidth(ph: { width?: number; height?: number }): number {
  const ratio = ph.width && ph.height ? ph.width / ph.height : 0.8;
  return Math.round(Math.min(Math.max(STRIP_H * ratio, 140), 330));
}

const DIET: Record<MatchProfile['diet'], string> = {
  vegetarian: 'Vegetarian',
  eggetarian: 'Eggetarian',
  non_vegetarian: 'Non-vegetarian',
  vegan: 'Vegan',
};

/**
 * Another family's bride/groom, opened from the matches feed. Photos follow their setting; contacts stay hidden.
 * With `preview=1` on your own profile: "View my profile", the same page as another family sees it before any invite
 * is accepted. Read-only: no favourite, invite, contact, chart or report actions.
 */
export default function MatchProfileScreen() {
  const { id, section, preview: previewParam } = useLocalSearchParams<{ id: string; section?: string; preview?: string }>();
  // "View horoscope" on a match card opens the profile scrolled to the horoscope part.
  const scrollRef = useRef<ScrollViewInstance>(null);
  const scrolledTo = useRef(false);
  const { activeProfile: viewer } = useSession();
  const [match, setMatch] = useState<MatchProfile | null | undefined>(undefined);
  const list = useShortlist();
  const { lang, t } = useLanguage();
  const [reportOpen, setReportOpen] = useState(false);
  const [hasHoroscope, setHasHoroscope] = useState(true);
  const [reports, setReports] = useState<SavedReport[]>([]);
  // Their chart is worked out only when tapped and kept in this screen only, never saved.
  const [chart, setChart] = useState<ChartPlacement[] | null>(null);
  const [chartShown, setChartShown] = useState(false);
  const [chartLoading, setChartLoading] = useState(false);
  const [chartError, setChartError] = useState<string | null>(null);

  async function toggleChart() {
    if (chartShown) return setChartShown(false);
    setChartShown(true);
    if (chart || !id) return;
    setChartLoading(true);
    setChartError(null);
    try {
      setChart(await viewProfileChart(id));
    } catch (e) {
      setChartError(e instanceof Error ? e.message : String(e));
    } finally {
      setChartLoading(false);
    }
  }

  const preview = previewParam === '1' && !!viewer && viewer.id === id;
  // In the preview, the horoscope part shows as any family that follows astrology would see it.
  const astrology = preview ? true : usesAstrology(viewer);
  useEffect(() => {
    if (!viewer || !id) return;
    if (preview) {
      previewAsOthers(viewer).then(setMatch);
      return;
    }
    getMatch(viewer, id).then(setMatch);
    if (!astrology) return; // horoscope matching off: no reports or horoscope lookups
    listSavedReports(viewer.id, id).then(setReports);
    getHoroscope(viewer.id).then((h) => setHasHoroscope(h != null));
  }, [viewer, id, astrology, preview]);

  if (match === undefined) return <ActivityIndicator color={colors.primary} style={{ marginTop: space(10) }} />;
  // Paused, married or outside this family's preferences.
  if (match === null) {
    return (
      <Text style={[styles.muted, { padding: space(5) }]}>
        {preview ? t('Finish the profile first: other families can’t see it yet.') : t('No longer available')}
      </Text>
    );
  }

  const m = match;
  const rows: [string, string | undefined][] = [
    ['Marital status', MARITAL[m.maritalStatus]],
    ['Height', formatHeight(m.heightCm)],
    ['Lives in', describePlace(m) ?? m.city],
    ['Religion', m.religion],
    ['Community', m.community],
    ['Mother tongue', m.motherTongue],
    ['Languages', m.languagesKnown.join(', ')],
    ['Education', m.education],
    ['Work', m.profession],
    ['Food', DIET[m.diet]],
    ['Siblings', describeSiblings(m.siblings, lang)],
    ['Father', m.familyDetails?.fatherOccupation],
    ['Mother', m.familyDetails?.motherOccupation],
    ['Family', describeFamily(m.familyDetails, t)],
    ['Native place', m.familyDetails?.nativePlace],
    ['Family lives in', describeFamilyHome(m.familyDetails, t)],
  ];

  return (
    <ScrollView ref={scrollRef} contentContainerStyle={{ padding: space(4), gap: space(4) }}>
      <Stack.Screen options={{ title: preview ? t('View my profile') : m.name.split(' ')[0] }} />
      {preview && (
        <View style={{ flexDirection: 'row', gap: space(2), alignItems: 'center', padding: space(3), borderRadius: radius.md, backgroundColor: colors.primarySoft }}>
          <Ionicons name="eye-outline" size={18} color={colors.primary} />
          <Text style={[styles.body, { flex: 1, color: colors.primary }]}>{t('This is how other families see your profile')}</Text>
        </View>
      )}

      <View style={{ flexDirection: 'row', gap: space(4), alignItems: 'center' }}>
        <MatchAvatar name={m.name} hasPhoto={m.hasPhoto} size={96} photoUri={m.photos[0]?.thumbUri} />
        <View style={{ flex: 1, gap: space(1.5) }}>
          <NameWithBadge verified={m.verified} style={styles.h1} badgeSize={18}>
            {m.name}, {m.age}
          </NameWithBadge>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space(1.5) }}>
            <Pill text={t(m.gender === 'female' ? 'Bride' : 'Groom')} tone="primary" />
          </View>
          {/* Only when the bride/groom has no account of their own (founder, 2026-12-07). */}
          {m.managedBy === 'family' && (
            <Text style={[styles.muted, { fontSize: 13 }]}>{t('Profile run by the family')}</Text>
          )}
          {m.photos.length === 0 && (
            <Text style={[styles.muted, { fontSize: 13 }]}>
              {t(m.hasPhoto ? '🔒 Photos show once an invite is accepted.' : 'No photo added yet.')}
            </Text>
          )}
        </View>
        {!preview && <HeartButton saved={list.isShortlisted(m.id)} onToggle={() => list.toggleShortlist(m.id)} name={m.name} />}
      </View>

      {m.photos.length > 0 && (
        // The photos this family may see (everyone, or after an accepted invite), main first.
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: space(2) }}>
          {m.photos.map((ph, i) => (
            <Image
              key={ph.uri}
              source={{ uri: ph.uri }}
              // As uploaded: the photo's own shape, never cropped or stretched (the card shows a square crop).
              style={{ width: photoWidth(ph), height: STRIP_H, borderRadius: radius.md }}
              resizeMode="contain"
              accessibilityLabel={t('Photo {n} of {name}', { n: i + 1, name: m.name.split(' ')[0] })}
            />
          ))}
        </ScrollView>
      )}

      {m.reasons.length > 0 && (
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space(1.5) }}>
          {m.reasons.map((r) => (
            <Pill key={r.kind} text={reasonText(r, t)} tone="green" />
          ))}
        </View>
      )}

      {m.about && (
        <Card>
          <Text style={styles.body}>{m.about}</Text>
        </Card>
      )}

      {m.familyWords.length > 0 && (
        <Card style={{ gap: space(3) }}>
          <Text style={styles.title}>What the family says</Text>
          {m.familyWords.map((w) => (
            <View key={w.by} style={{ gap: space(1) }}>
              <Text style={[styles.body, { fontStyle: 'italic' }]}>“{w.text}”</Text>
              <Text style={[styles.muted, { fontSize: 13 }]}>
                {w.by}, {w.relationshipLabel.toLowerCase()}
              </Text>
            </View>
          ))}
        </Card>
      )}

      <Card style={{ gap: space(2.5) }}>
        {rows
          .filter(([, v]) => v)
          .map(([label, v]) => (
            <InfoRow key={label} label={label} value={v as string} />
          ))}
      </Card>

      {astrology && !m.sharesHoroscope && (
        <Text style={styles.muted}>{t('This family doesn’t follow astrology for matching.')}</Text>
      )}
      {astrology && m.sharesHoroscope && (
        <View
          onLayout={(e) => {
            if (section !== 'horoscope' || scrolledTo.current) return;
            scrolledTo.current = true;
            const y = e.nativeEvent.layout.y;
            setTimeout(() => scrollRef.current?.scrollTo({ y: Math.max(0, y - space(4)), animated: true }), 50);
          }}
        >
        <Card style={{ gap: space(2) }}>
          <Text style={styles.title}>{t('Horoscope')}</Text>
          <HoroscopeLanguageSwitch motherTongue={viewer?.motherTongue} />
          <View style={{ flexDirection: 'row', gap: space(4) }}>
            <SignTile kind="rasi" name={m.rasi} label="Rasi" />
            <SignTile kind="nakshatra" name={m.nakshatra} label="Nakshatram" />
          </View>
          {preview ? (
            <Text style={styles.muted}>{t('Each family sees the porutham with their own horoscope here.')}</Text>
          ) : m.horoscopeMatch != null ? (
            <Text style={styles.muted}>
              Porutham with your horoscope: <Text style={{ fontWeight: '800', color: colors.accentInk }}>{formatPorutham(m.horoscopeMatch)}</Text>
              {ENGINE_ON ? '' : ' (demo values)'}
            </Text>
          ) : (
            <Text style={styles.muted}>
              {hasHoroscope
                ? 'The porutham score isn’t available right now. Please try again in a little while.'
                : 'Add your birth details to see the porutham.'}
            </Text>
          )}
          {ENGINE_ON && !preview && (
            <Button
              title={chartShown ? 'Hide chart' : 'View chart'}
              icon="grid-outline"
              variant="ghost"
              loading={chartLoading}
              onPress={toggleChart}
            />
          )}
          {chartShown && chart && <BirthChart chart={chart} />}
          {chartShown && chartError ? <Text style={{ color: colors.danger }}>{chartError}</Text> : null}
          {!preview && <SavedReports reports={reports} />}
          {ENGINE_ON && !preview && viewer && canMakePoruthamReport(viewer, m.id) && (
            <Button
              title="Download detailed porutham report"
              icon="download-outline"
              variant="secondary"
              onPress={() => setReportOpen(true)}
            />
          )}
        </Card>
        </View>
      )}
      {viewer && astrology && !preview && (
        <ReportPurchaseSheet
          product="porutham_report"
          visible={reportOpen}
          onClose={() => setReportOpen(false)}
          forWhom={`${viewer.fullName.split(' ')[0]} & ${m.name.split(' ')[0]}`}
          makeReport={(language, receipt) => getPoruthamReport(viewer, m.id, language, receipt)}
          onMade={() => listSavedReports(viewer.id, m.id).then(setReports)}
        />
      )}

      {!preview && <ParentContact profileId={m.id} />}
      {!preview && <InvitePanel m={m} />}
    </ScrollView>
  );
}

/** A rasi or star in its gold medallion, with the name. The icon is never explained in words (founder, 2026-12-06). */
function SignTile({ kind, name, label }: { kind: AstroKind; name: string; label: string }) {
  // In the horoscope language (Tamil by default).
  const { t, lang } = useHoroscopeLanguage();
  const shown = lang === 'ta' ? (findSign(kind, name)?.tamil ?? name) : name;
  return (
    <View style={{ flex: 1, flexDirection: 'row', alignItems: 'center', gap: space(2.5) }}>
      <AstroIcon kind={kind} name={name} size={44} medallion />
      <View style={{ flex: 1 }}>
        <Text style={styles.caption}>{t(label)}</Text>
        <Text style={[styles.body, { fontWeight: '700' }]}>{shown}</Text>
      </View>
    </View>
  );
}
