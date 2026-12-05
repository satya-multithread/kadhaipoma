import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import { AstroIcon } from '@/components/AstroIcon';
import { type AstroKind, findSign } from '@/constants/astro';
import React, { useEffect, useState } from 'react';
import { ActivityIndicator, Alert, ScrollView, Text, View } from 'react-native';
import { MatchAvatar } from '@/components/MatchCard';
import { Button, Card, Pill, styles } from '@/components/ui';
import { colors, space } from '@/constants/theme';
import { getMatch } from '@/services/discovery';
import { formatHeight } from '@/services/onboardingScript';
import { useSession } from '@/state/session';
import { useShortlist } from '@/state/shortlist';
import type { MatchProfile } from '@/types/domain';

const MARITAL: Record<MatchProfile['maritalStatus'], string> = {
  never_married: 'Never married',
  divorced: 'Divorced',
  widowed: 'Widowed',
  awaiting_divorce: 'Awaiting divorce',
};
const DIET: Record<MatchProfile['diet'], string> = {
  vegetarian: 'Vegetarian',
  eggetarian: 'Eggetarian',
  non_vegetarian: 'Non-vegetarian',
  vegan: 'Vegan',
};

/** Another family's bride/groom, opened from the matches feed. Photo and contacts stay hidden for now. */
export default function MatchProfileScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { activeProfile: viewer } = useSession();
  const [match, setMatch] = useState<MatchProfile | null | undefined>(undefined);
  const list = useShortlist();
  const router = useRouter();
  const [busy, setBusy] = useState<'star' | null>(null);

  async function run(kind: 'star', fn: () => Promise<void>) {
    setBusy(kind);
    try {
      await fn();
    } catch (e) {
      Alert.alert('Couldn’t do that', e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(null);
    }
  }

  useEffect(() => {
    if (!viewer || !id) return;
    getMatch(viewer, id).then(setMatch);
  }, [viewer, id]);

  if (match === undefined) return <ActivityIndicator color={colors.primary} style={{ marginTop: space(10) }} />;
  if (match === null) return <Text style={[styles.muted, { padding: space(5) }]}>This profile isn’t available.</Text>;

  const m = match;
  const rows: [string, string | undefined][] = [
    ['Marital status', MARITAL[m.maritalStatus]],
    ['Height', formatHeight(m.heightCm)],
    ['Lives in', m.city],
    ['Religion', m.religion],
    ['Community', m.community],
    ['Mother tongue', m.motherTongue],
    ['Languages', m.languagesKnown.join(', ')],
    ['Education', m.education],
    ['Work', m.profession],
    ['Food', DIET[m.diet]],
  ];

  return (
    <ScrollView contentContainerStyle={{ padding: space(4), gap: space(4) }}>
      <Stack.Screen options={{ title: m.name.split(' ')[0] }} />

      <View style={{ flexDirection: 'row', gap: space(4), alignItems: 'center' }}>
        <MatchAvatar name={m.name} hasPhoto={m.hasPhoto} size={96} />
        <View style={{ flex: 1, gap: space(1.5) }}>
          <Text style={styles.h1}>
            {m.name}, {m.age}
          </Text>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space(1.5) }}>
            <Pill text={m.gender === 'female' ? 'Bride' : 'Groom'} tone="gold" />
            <Pill text={m.managedBy === 'family' ? 'Managed by family' : 'Manages own profile'} />
          </View>
          <Text style={[styles.muted, { fontSize: 12 }]}>
            {m.hasPhoto ? '🔒 Photos show once an interest is accepted.' : 'No photo added yet.'}
          </Text>
        </View>
      </View>

      {m.reasons.length > 0 && (
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space(1.5) }}>
          {m.reasons.map((r) => (
            <Pill key={r} text={r} tone="green" />
          ))}
        </View>
      )}

      {m.about && (
        <Card>
          <Text style={styles.body}>{m.about}</Text>
        </Card>
      )}

      {m.familyWords.length > 0 && (
        <Card style={{ gap: space(3), borderColor: colors.accentSoft, backgroundColor: colors.accentSoft }}>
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
            <View key={label} style={{ flexDirection: 'row', gap: space(3) }}>
              <Text style={[styles.muted, { width: 116 }]}>{label}</Text>
              <Text style={[styles.body, { flex: 1 }]}>{v}</Text>
            </View>
          ))}
      </Card>

      <Card style={{ gap: space(2) }}>
        <Text style={styles.title}>Horoscope</Text>
        <View style={{ flexDirection: 'row', gap: space(4) }}>
          <SignTile kind="rasi" name={m.rasi} label="Rasi" />
          <SignTile kind="nakshatra" name={m.nakshatra} label="Nakshatram" />
        </View>
        {m.horoscopeMatch != null ? (
          <Text style={styles.muted}>{m.horoscopeMatch} of 10 poruthams match with your horoscope (demo values).</Text>
        ) : (
          <Text style={styles.muted}>Add your birth details to see the porutham.</Text>
        )}
      </Card>

      <View style={{ gap: space(2) }}>
        {list.hasSent(m.id) ? (
          <Card style={{ backgroundColor: '#E4F2E5', borderColor: '#E4F2E5' }}>
            <Text style={[styles.body, { color: colors.success, fontWeight: '700' }]}>✓ Interest sent</Text>
            <Text style={styles.muted}>Waiting for {m.name.split(' ')[0]}’s family to respond.</Text>
          </Card>
        ) : list.decide?.allowed ? (
          <Button
            title="Send interest"
            icon="heart"
            onPress={() => router.push({ pathname: '/interest/[profileId]', params: { profileId: m.id } })}
          />
        ) : list.decide ? (
          <Text style={[styles.muted, { textAlign: 'center' }]}>{list.decide.reason}</Text>
        ) : null}
        <Button
          title={list.isShortlisted(m.id) ? '★  Shortlisted' : '☆  Add to shortlist'}
          variant="secondary"
          onPress={() => run('star', () => list.toggleShortlist(m.id))}
          loading={busy === 'star'}
        />
      </View>
    </ScrollView>
  );
}

/** A rasi or star in its gold medallion, with the name and what the symbol is. */
function SignTile({ kind, name, label }: { kind: AstroKind; name: string; label: string }) {
  const sign = findSign(kind, name);
  return (
    <View style={{ flex: 1, flexDirection: 'row', alignItems: 'center', gap: space(2.5) }}>
      <AstroIcon kind={kind} name={name} size={44} medallion />
      <View style={{ flex: 1 }}>
        <Text style={styles.caption}>{label}</Text>
        <Text style={[styles.body, { fontWeight: '700' }]}>{name}</Text>
        {sign ? <Text style={[styles.caption, { fontWeight: '400' }]}>{sign.symbol}</Text> : null}
      </View>
    </View>
  );
}
