import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import React, { useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { colors, fonts, gradientFor, radius, space } from '@/constants/theme';
import { fetchWeddingMatches, upcomingWeddings } from '@/services/discovery';
import type { Profile, WeddingEvent, WeddingMatch } from '@/types/domain';
import { Button, formatDate, styles } from './ui';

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

  const short = (iso: string) => {
    const [y, m, d] = iso.split('-').map(Number);
    return new Date(y, m - 1, d).toLocaleDateString(undefined, {
      day: 'numeric',
      month: 'short',
    });
  };

  return (
    <LinearGradient colors={['#FCEFD3', '#F6DDB0']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={s.wrap}>
      <View style={{ gap: space(1) }}>
        <Text style={styles.overline}>Only on Kadhaipoma</Text>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: space(2) }}>
          <Ionicons name="flower" size={22} color={colors.primary} />
          <Text style={s.title}>Kalyana Virunthu</Text>
        </View>
        <Text style={[styles.body, { color: colors.accentInk }]}>
          {upcoming.length === 0
            ? 'Meet families at the weddings you’re already going to.'
            : `${who[0].toUpperCase()}${who.slice(1)} going to the same weddings as you. Meet them there, with both families around.`}
        </Text>
      </View>

      {upcoming.length === 0 ? (
        <View style={{ gap: space(3) }}>
          <Text style={styles.body}>
            Going to a wedding in the next few months? Scan the invitation, and we’ll show you {who} from your circle
            who are going too.
          </Text>
          <Button title="Scan a wedding invitation" icon="scan-outline" onPress={onScan} />
        </View>
      ) : matches === null ? (
        <ActivityIndicator color={colors.primary} style={{ marginVertical: space(4) }} />
      ) : (
        <View style={{ gap: space(3) }}>
          {matches.length > 0 ? (
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={{ gap: space(3), paddingRight: space(1) }}
            >
              {matches.map(({ attendee: a, event: e }) => (
                <Pressable
                  key={`${a.id}-${e.id}`}
                  onPress={() => onOpenEvent(e.id)}
                  accessibilityRole="button"
                  accessibilityLabel={`${a.name}, at ${e.brideName} and ${e.groomName}'s wedding`}
                  style={({ pressed }) => [s.person, pressed && { opacity: 0.88 }]}
                >
                  <LinearGradient
                    colors={gradientFor(a.name)}
                    start={{ x: 0, y: 0 }}
                    end={{ x: 1, y: 1 }}
                    style={s.tile}
                  >
                    <Text style={s.mono}>{a.name.charAt(0).toUpperCase()}</Text>
                    <View style={s.lock}>
                      <Ionicons name="lock-closed" size={11} color={colors.primary} />
                    </View>
                    {a.horoscopeMatch != null && (
                      <View style={s.badge}>
                        <Ionicons name="sparkles" size={10} color={colors.accentInk} />
                        <Text style={s.badgeText}>{a.horoscopeMatch}/10</Text>
                      </View>
                    )}
                  </LinearGradient>
                  <View style={{ padding: space(3), gap: 2 }}>
                    <Text style={s.name} numberOfLines={1}>
                      {a.name}, {a.age}
                    </Text>
                    <Text style={[styles.muted, { fontSize: 13 }]} numberOfLines={1}>
                      {a.profession}
                    </Text>
                    <View style={s.at}>
                      <Ionicons name="calendar-outline" size={12} color={colors.primary} />
                      <Text style={s.atText} numberOfLines={1}>
                        {short(e.date)} · {e.brideName.split(' ')[0]} & {e.groomName.split(' ')[0]}
                      </Text>
                    </View>
                  </View>
                </Pressable>
              ))}
            </ScrollView>
          ) : (
            hidden.length === 0 && (
              <Text style={styles.muted}>
                No matches have said they’re going yet. We’ll show them here as families join.
              </Text>
            )
          )}

          {hidden.map((e) => (
            <Pressable key={e.id} onPress={() => onOpenEvent(e.id)} accessibilityRole="button" style={s.hiddenRow}>
              <Ionicons name="eye-off-outline" size={18} color={colors.muted} />
              <Text style={[styles.body, { flex: 1, fontSize: 14 }]}>
                See who’s coming to {e.brideName.split(' ')[0]} & {e.groomName.split(' ')[0]}’s wedding on{' '}
                {formatDate(e.date)}. Turn on “Show my profile” for it.
              </Text>
              <Ionicons name="chevron-forward" size={18} color={colors.primary} />
            </Pressable>
          ))}

          <Pressable onPress={onScan} accessibilityRole="button" style={s.scan}>
            <Ionicons name="scan-outline" size={16} color={colors.primary} />
            <Text style={{ color: colors.primary, fontWeight: '700' }}>Scan another invitation</Text>
          </Pressable>
        </View>
      )}
    </LinearGradient>
  );
}

const s = StyleSheet.create({
  wrap: {
    borderRadius: radius.lg,
    padding: space(5),
    gap: space(4),
    marginVertical: space(2),
  },
  title: {
    fontFamily: fonts.display,
    fontSize: 26,
    lineHeight: 32,
    color: colors.primaryDark,
  },
  person: {
    width: 156,
    backgroundColor: colors.surface,
    borderRadius: radius.md,
    overflow: 'hidden',
  },
  tile: { height: 112, alignItems: 'center', justifyContent: 'center' },
  mono: {
    fontFamily: fonts.display,
    fontSize: 52,
    color: 'rgba(255,255,255,0.55)',
  },
  lock: {
    position: 'absolute',
    top: space(2),
    right: space(2),
    backgroundColor: '#fff',
    borderRadius: 999,
    padding: 4,
  },
  badge: {
    position: 'absolute',
    bottom: space(2),
    left: space(2),
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    backgroundColor: colors.accentSoft,
    borderRadius: 999,
    paddingHorizontal: space(2),
    paddingVertical: 3,
  },
  badgeText: { fontSize: 11, fontWeight: '800', color: colors.accentInk },
  name: { fontFamily: fonts.display, fontSize: 17, color: colors.text },
  at: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space(1),
    marginTop: space(1.5),
  },
  atText: { flex: 1, fontSize: 12, fontWeight: '600', color: colors.primary },
  hiddenRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space(3),
    backgroundColor: 'rgba(255,255,255,0.75)',
    borderRadius: radius.sm,
    padding: space(3),
  },
  scan: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space(1.5),
    alignSelf: 'flex-start',
    paddingVertical: space(1),
  },
});
