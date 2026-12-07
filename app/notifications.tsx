import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import React, { useEffect, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { MatchAvatar } from '@/components/MatchCard';
import { VerifiedBadge } from '@/components/VerifiedBadge';
import { EmptyState, styles } from '@/components/ui';
import { colors, radius, space } from '@/constants/theme';
import { timeAgo } from '@/services/notifications';
import { useT } from '@/state/language';
import { useShortlist } from '@/state/shortlist';

/**
 * The bell's list: families who invited this profile to talk, and families who accepted its invite. Tapping a
 * row opens their profile (where the answer, or the conversation, lives). Opening the list marks it read.
 */
export default function NotificationsScreen() {
  const router = useRouter();
  const t = useT();
  const { notifications, markAllRead, waiting, refresh } = useShortlist();
  // Which rows were new when the screen opened: they keep their highlight until the user leaves.
  const [newIds] = useState(() => new Set(notifications.filter((n) => n.unread).map((n) => n.id)));

  useEffect(() => {
    refresh().then(markAllRead);
    // Once, on open.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const open = (id: string) => router.push({ pathname: '/profile/[id]', params: { id } });

  return (
    <ScrollView contentContainerStyle={{ padding: space(4), gap: space(3), paddingBottom: space(10) }}>
      {waiting.length > 0 && (
        <Pressable
          onPress={() => router.push('/invites')}
          accessibilityRole="button"
          style={({ pressed }) => [s.invites, pressed && { opacity: 0.85 }]}
        >
          <Ionicons name="mail-unread-outline" size={20} color={colors.accentInk} />
          <Text style={[styles.body, { flex: 1, fontWeight: '700', color: colors.accentInk }]}>
            {t(waiting.length === 1 ? '1 family would like to talk' : '{n} families would like to talk', {
              n: waiting.length,
            })}
          </Text>
          <Ionicons name="chevron-forward" size={18} color={colors.accentInk} />
        </Pressable>
      )}

      {notifications.length === 0 ? (
        <EmptyState
          icon="notifications-outline"
          title={t('Nothing new yet')}
          text={t('When a family invites you to talk, or accepts your invite, you’ll see it here.')}
        />
      ) : (
        <View style={s.list}>
          {notifications.map((n, i) => (
            <Pressable
              key={n.id}
              onPress={() => (n.kind === 'still_looking' ? router.navigate('/matches') : open(n.profileId))}
              accessibilityRole="button"
              style={({ pressed }) => [
                s.row,
                i > 0 && s.rowBorder,
                newIds.has(n.id) && { backgroundColor: colors.accentSoft },
                pressed && { opacity: 0.8 },
              ]}
            >
              {n.kind === 'still_looking' ? (
                <View style={s.checkIcon}>
                  <Ionicons name="heart-outline" size={22} color={colors.primary} />
                </View>
              ) : (
                <MatchAvatar name={n.name} hasPhoto={false} size={48} />
              )}
              <View style={{ flex: 1, gap: space(0.5) }}>
                {n.kind === 'still_looking' ? (
                  <Text style={styles.body}>{t('Are you still looking? Tap to answer.')}</Text>
                ) : (
                  <Text style={styles.body}>
                    <Text style={{ fontWeight: '700' }}>{n.name.split(' ')[0]}</Text>
                    {n.verified ? (
                      <>
                        {'\u00A0'}
                        <VerifiedBadge size={15} inline />
                      </>
                    ) : null}
                    {' '}
                    {t(n.kind === 'invited' ? 'and family would like to talk' : 'and family accepted your invite')}
                  </Text>
                )}
                <Text style={[styles.caption, { color: colors.muted }]}>
                  {t(n.kind === 'invited' ? 'Invite' : n.kind === 'accepted' ? 'Accepted' : 'Every few months')} ·{' '}
                  {t(timeAgo(n.at))}
                </Text>
              </View>
              {newIds.has(n.id) && <View style={s.dot} />}
            </Pressable>
          ))}
        </View>
      )}
    </ScrollView>
  );
}

const s = StyleSheet.create({
  invites: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space(3),
    minHeight: 52,
    paddingHorizontal: space(4),
    borderRadius: radius.md,
    backgroundColor: colors.accentSoft,
    borderWidth: 1,
    borderColor: colors.accent,
  },
  list: {
    backgroundColor: colors.surface,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    overflow: 'hidden',
  },
  row: { flexDirection: 'row', alignItems: 'center', gap: space(3), padding: space(3.5), minHeight: 72 },
  rowBorder: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.border },
  dot: { width: 9, height: 9, borderRadius: 5, backgroundColor: colors.accent },
  checkIcon: {
    width: 48,
    height: 48,
    borderRadius: 24,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.primarySoft,
  },
});
