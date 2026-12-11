import { useRouter } from 'expo-router';
import React, { useEffect, useState } from 'react';
import { ActivityIndicator, Text, View } from 'react-native';
import { HiddenToast } from '@/components/HiddenToast';
import { LiveMatchCard } from '@/components/MatchCard';
import { UnavailableRow } from '@/components/UnavailableRow';
import { TabScreen } from '@/components/TabScreen';
import { Card, EmptyState, ScreenHeader, SectionHeader, styles } from '@/components/ui';
import { colors, space } from '@/constants/theme';
import { getMatch } from '@/services/discovery';
import { useSession } from '@/state/session';
import { useShortlist } from '@/state/shortlist';
import { useUnavailable } from '@/state/useUnavailable';
import type { MatchProfile } from '@/types/domain';
import { useT } from '@/state/language';

/** Favourites (the heart list) and interests sent, for the profile the user is acting for. Shared with the family. */
export default function FavouritesScreen() {
  const router = useRouter();
  const t = useT();
  const { activeProfile: viewer } = useSession();
  const { shortlisted: allSaved, sentTo, sent: sentInterests, decide, hidden } = useShortlist();
  // Profiles this person chose "Don't show" for stay out of their view (the shared list itself is unchanged).
  const shortlisted = allSaved.filter((id) => !hidden.has(id));
  const [profiles, setProfiles] = useState<Record<string, MatchProfile> | null>(null);

  const ids = [...new Set([...sentTo, ...shortlisted])];
  const idsKey = ids.join(',');
  // Saved profiles that paused or married since: "No longer available" instead of their card.
  const gone = useUnavailable(ids);

  useEffect(() => {
    if (!viewer) return;
    let live = true;
    const wanted = idsKey ? idsKey.split(',') : [];
    Promise.all(wanted.map((id) => getMatch(viewer, id))).then((found) => {
      if (!live) return;
      const byId: Record<string, MatchProfile> = {};
      found.forEach((m) => {
        if (m) byId[m.id] = m;
      });
      setProfiles(byId);
    });
    return () => {
      live = false;
    };
  }, [viewer, idsKey]);

  if (!viewer) return null;
  const openMatch = (id: string) => router.push({ pathname: '/profile/[id]', params: { id } });
  const sent = sentTo.map((id) => profiles?.[id]).filter((m): m is MatchProfile => !!m);
  const saved = shortlisted
    .filter((id) => !sentTo.includes(id))
    .map((id) => profiles?.[id])
    .filter((m): m is MatchProfile => !!m);

  return (
    <TabScreen
      footer={<HiddenToast />}
      header={<ScreenHeader title={t('Shortlisted')} subtitle={t('Everyone in the family on this profile sees the same list.')} />}
    >
      {decide && !decide.allowed && (
        <Card style={{ backgroundColor: colors.primaryTint, borderColor: 'transparent', boxShadow: 'none' }}>
          <Text style={[styles.body, { color: colors.text }]}>{t(decide.reason, decide.params)}</Text>
        </Card>
      )}

      {profiles === null ? (
        <ActivityIndicator color={colors.primary} style={{ marginTop: space(8) }} />
      ) : ids.length === 0 ? (
        <EmptyState
          icon="heart-outline"
          title={t('No favourites yet')}
          text={t('Tap the heart on any match to keep them here.')}
          action={{ title: t('See matches'), icon: 'people-outline', onPress: () => router.push('/matches') }}
        />
      ) : (
        <>
          {sent.length > 0 && (
            <View style={{ gap: space(3) }}>
              <SectionHeader title={t('Invite sent')} detail={t('{n} waiting for a reply', { n: sent.length })} />
              {sent.map((m) => {
                const interest = sentInterests.find((i) => i.toProfileId === m.id);
                return (
                  <View key={m.id} style={{ gap: space(1.5) }}>
                    <LiveMatchCard match={m} onPress={() => openMatch(m.id)} />
                    {interest && (
                      <Text style={[styles.muted, { fontSize: 13, paddingHorizontal: space(2) }]}>
                        {t(interest.reasons.length > 1 ? 'Your reasons' : 'Your reason')}: “{interest.reasons.map((r) => t(r)).join(' · ')}”{interest.note ? ` · ${interest.note}` : ''}
                      </Text>
                    )}
                  </View>
                );
              })}
            </View>
          )}
          {saved.length > 0 && (
            <View style={{ gap: space(3) }}>
              {sent.length > 0 && <SectionHeader title={t('Favourites')} detail={String(saved.length)} />}
              {saved.map((m) => (
                <LiveMatchCard key={m.id} match={m} onPress={() => openMatch(m.id)} />
              ))}
            </View>
          )}
          {ids.some((id) => gone[id]) && (
            <View style={{ gap: space(2) }}>
              {ids
                .filter((id) => gone[id])
                .map((id) => (
                  <UnavailableRow key={id} name={gone[id]} />
                ))}
            </View>
          )}
        </>
      )}
    </TabScreen>
  );
}
