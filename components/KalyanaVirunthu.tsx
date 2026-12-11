import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import React, { useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { colors, fonts, gradientFor, placeholderInk, radius, space, virunthuGradient } from '@/constants/theme';
import { fetchWeddingMatches, upcomingWeddings } from '@/services/discovery';
import { usesAstrology } from '@/services/permissions';
import { useShortlist } from '@/state/shortlist';
import type { Profile, WeddingEvent, WeddingMatch } from '@/types/domain';
import { NameWithBadge } from './VerifiedBadge';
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
  const [fetched, setMatches] = useState<WeddingMatch[] | null>(null);
  // "Don't show" applies here too, for the person who chose it.
  const { hidden: hiddenIds } = useShortlist();
  const matches = fetched && fetched.filter((x) => !hiddenIds.has(x.attendee.id));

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
    <LinearGradient colors={virunthuGradient} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={s.wrap}>
      <View style={{ gap: space(1) }}>
        <Text style={[styles.overline, { color: colors.gold }]}>Only on Kadhaipoma</Text>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: space(2) }}>
          <Ionicons name="flower" size={22} color={colors.gold} />
          <Text style={s.title}>Kalyana Virunthu</Text>
        </View>
        <Text style={[styles.body, { color: IVORY_SOFT }]}>
          {upcoming.length === 0
            ? 'Meet families at the weddings you’re already going to.'
            : `${who[0].toUpperCase()}${who.slice(1)} going to the same weddings as you. Meet them there, with both families around.`}
        </Text>
      </View>

      {upcoming.length === 0 ? (
        <View style={{ gap: space(3) }}>
          <Text style={[styles.body, { color: IVORY_SOFT }]}>
            Going to a wedding in the next few months? Scan the invitation, and we’ll show you {who} from your circle
            who are going too.
          </Text>
          <Button title="Scan a wedding invitation" icon="scan-outline" variant="gold" onPress={onScan} />
        </View>
      ) : matches === null ? (
        <ActivityIndicator color={colors.gold} style={{ marginVertical: space(4) }} />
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
                      <Ionicons name="lock-closed" size={11} color={colors.muted} />
                    </View>
                    {usesAstrology(viewer) && a.horoscopeMatch != null && (
                      <View style={s.badge}>
                        <Ionicons name="sparkles" size={11} color={colors.accentInk} />
                        <Text style={s.badgeText}>{a.horoscopeMatch}/10</Text>
                      </View>
                    )}
                  </LinearGradient>
                  <View style={{ padding: space(3), gap: 2 }}>
                    <NameWithBadge verified={a.verified} style={s.name} numberOfLines={1}>
                      {a.name}, {a.age}
                    </NameWithBadge>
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
              <Text style={[styles.muted, { color: IVORY_SOFT }]}>
                No matches have said they’re going yet. We’ll show them here as families join.
              </Text>
            )
          )}

          {hidden.map((e) => (
            <Pressable key={e.id} onPress={() => onOpenEvent(e.id)} accessibilityRole="button" style={s.hiddenRow}>
              <Ionicons name="eye-off-outline" size={18} color={colors.gold} />
              <Text style={[styles.body, { flex: 1, fontSize: 14, color: IVORY_SOFT }]}>
                See who’s coming to {e.brideName.split(' ')[0]} & {e.groomName.split(' ')[0]}’s wedding on{' '}
                {formatDate(e.date)}. Turn on “Show my profile” for it.
              </Text>
              <Ionicons name="chevron-forward" size={18} color={colors.gold} />
            </Pressable>
          ))}

          <Pressable onPress={onScan} accessibilityRole="button" style={s.scan}>
            <Ionicons name="scan-outline" size={16} color={colors.gold} />
            <Text style={{ color: colors.gold, fontWeight: '700' }}>Scan another invitation</Text>
          </Pressable>
        </View>
      )}
    </LinearGradient>
  );
}

/** Soft ivory for body text on the wine block (passes 4.5:1). */
const IVORY_SOFT = '#F1E4D6';

const s = StyleSheet.create({
  wrap: {
    borderRadius: radius.lg,
    padding: space(5),
    gap: space(4),
    marginVertical: space(2),
    borderWidth: 1,
    borderColor: 'rgba(227,194,122,0.55)',
  },
  title: {
    fontFamily: fonts.brand,
    fontSize: 27,
    lineHeight: 31,
    color: '#FBF3E4',
  },
  person: {
    width: 156,
    backgroundColor: colors.surface,
    borderRadius: radius.md,
    overflow: 'hidden',
  },
  tile: { height: 112, alignItems: 'center', justifyContent: 'center' },
  mono: {
    fontFamily: fonts.brand,
    fontSize: 60,
    color: placeholderInk,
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
    backgroundColor: 'rgba(255,255,255,0.9)',
    borderRadius: 999,
    paddingHorizontal: space(2),
    paddingVertical: 3,
  },
  badgeText: { fontSize: 12, fontWeight: '600', color: colors.accentInk },
  name: { fontFamily: fonts.semibold, fontSize: 15, color: colors.text },
  at: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space(1),
    marginTop: space(1.5),
  },
  atText: { flex: 1, fontSize: 13, fontWeight: '600', color: colors.primary },
  hiddenRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space(3),
    backgroundColor: 'rgba(255,255,255,0.08)',
    borderWidth: 1,
    borderColor: 'rgba(227,194,122,0.3)',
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
