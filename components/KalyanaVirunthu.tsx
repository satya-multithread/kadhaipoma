import React, { useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { colors, radius, space } from '@/constants/theme';
import { fetchWeddingMatches, upcomingWeddings } from '@/services/discovery';
import type { Profile, WeddingEvent, WeddingMatch } from '@/types/domain';
import { MatchAvatar } from './MatchCard';
import { Button, Pill, formatDate, styles } from './ui';

interface KalyanaVirunthuProps {
  viewer: Profile;
  events: WeddingEvent[];
  onOpenEvent: (eventId: string) => void;
  onScan: () => void;
}

/**
 * "Kalyana Virunthu": the app's own twist on the standard matches feed. It highlights matches who will be at the
 * same weddings as you in the next few months, so the two families can meet there, among people they both know.
 */
export function KalyanaVirunthu({ viewer, events, onOpenEvent, onScan }: KalyanaVirunthuProps) {
  const upcoming = upcomingWeddings(events);
  const hidden = upcoming.filter((e) => !e.visibleToOthers);
  const [matches, setMatches] = useState<WeddingMatch[] | null>(null);

  useEffect(() => {
    let live = true;
    setMatches(null);
    fetchWeddingMatches(viewer, events)
      .then((m) => live && setMatches(m))
      .catch(() => live && setMatches([]));
    return () => {
      live = false;
    };
  }, [viewer, events]);

  const who = viewer.gender === 'female' ? 'grooms' : 'brides';

  return (
    <View style={s.wrap}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: space(2) }}>
        <Text style={{ fontSize: 26 }}>🪷</Text>
        <View style={{ flex: 1 }}>
          <Text style={s.title}>Kalyana Virunthu</Text>
          <Text style={[styles.muted, { fontSize: 13 }]}>Meet them at a wedding you’re both attending</Text>
        </View>
      </View>

      {upcoming.length === 0 ? (
        <View style={{ gap: space(3) }}>
          <Text style={styles.body}>
            Going to a wedding in the next few months? Scan the invitation, and we’ll show you {who} from your circle who
            are going too. Meet them there, with both families around.
          </Text>
          <Button title="Scan a wedding invitation" onPress={onScan} />
        </View>
      ) : matches === null ? (
        <ActivityIndicator color={colors.primary} style={{ marginVertical: space(4) }} />
      ) : (
        <View style={{ gap: space(3) }}>
          {matches.length > 0 ? (
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: space(3) }}>
              {matches.map(({ attendee: a, event: e }) => (
                <Pressable
                  key={`${a.id}-${e.id}`}
                  onPress={() => onOpenEvent(e.id)}
                  accessibilityRole="button"
                  style={({ pressed }) => [s.person, pressed && { opacity: 0.85 }]}
                >
                  <MatchAvatar name={a.name} hasPhoto size={56} />
                  <Text style={[styles.body, { fontWeight: '700' }]} numberOfLines={1}>
                    {a.name}, {a.age}
                  </Text>
                  <Text style={[styles.muted, { fontSize: 13 }]} numberOfLines={1}>
                    {a.profession}
                  </Text>
                  {a.horoscopeMatch != null && <Pill text={`${a.horoscopeMatch}/10 porutham`} tone="gold" />}
                  <View style={s.at}>
                    <Text style={[styles.muted, { fontSize: 12 }]} numberOfLines={1}>
                      💐 {e.brideName.split(' ')[0]} & {e.groomName.split(' ')[0]}
                    </Text>
                    <Text style={[styles.muted, { fontSize: 12 }]} numberOfLines={1}>
                      {formatDate(e.date)}
                    </Text>
                  </View>
                </Pressable>
              ))}
            </ScrollView>
          ) : (
            hidden.length === 0 && (
              <Text style={styles.muted}>No matches have said they’re going yet. We’ll show them here as families join.</Text>
            )
          )}

          {hidden.map((e) => (
            <Pressable key={e.id} onPress={() => onOpenEvent(e.id)} accessibilityRole="button" style={s.hiddenRow}>
              <Text style={[styles.body, { flex: 1 }]}>
                See who’s coming to {e.brideName.split(' ')[0]} & {e.groomName.split(' ')[0]}’s wedding on{' '}
                {formatDate(e.date)}. Turn on “Show my profile” for it.
              </Text>
              <Text style={{ color: colors.primary, fontWeight: '700' }}>Open ›</Text>
            </Pressable>
          ))}

          <Pressable onPress={onScan} accessibilityRole="button">
            <Text style={{ color: colors.primary, fontWeight: '700' }}>+ Scan another invitation</Text>
          </Pressable>
        </View>
      )}
    </View>
  );
}

const s = StyleSheet.create({
  wrap: {
    backgroundColor: '#FBF0D9',
    borderRadius: radius.md,
    borderWidth: 1.5,
    borderColor: colors.accent,
    padding: space(4),
    gap: space(3),
  },
  title: { fontSize: 20, fontWeight: '800', color: '#8A6416' },
  person: {
    width: 168,
    backgroundColor: colors.surface,
    borderRadius: radius.md,
    padding: space(3),
    gap: space(1.5),
  },
  at: { borderTopWidth: 1, borderTopColor: colors.border, paddingTop: space(1.5), marginTop: space(0.5) },
  hiddenRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space(3),
    backgroundColor: colors.surface,
    borderRadius: radius.sm,
    padding: space(3),
  },
});
