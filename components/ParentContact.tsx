import { Ionicons } from '@expo/vector-icons';
import { useFocusEffect } from 'expo-router';
import React, { useCallback, useState } from 'react';
import { Linking, Pressable, Text, View } from 'react-native';
import { colors, fonts, space } from '@/constants/theme';
import { getContactCard } from '@/services/contacts';
import { useT } from '@/state/language';
import { useSession } from '@/state/session';
import type { ContactCard, ContactRelation } from '@/types/domain';
import { Card, styles } from './ui';

export const RELATION_LABEL: Record<ContactRelation, string> = {
  father: 'Father',
  mother: 'Mother',
  guardian: 'Guardian',
};

/**
 * The parent's number on another family's profile (founder, 2026-12-07): relation, name and work, the number masked to
 * its last two digits until an invite between the families is accepted, then in full with tap to call. Nothing at
 * all when they haven't added one. The masking is done by the service, never here.
 */
export function ParentContact({ profileId }: { profileId: string }) {
  const t = useT();
  const { session, activeProfile } = useSession();
  const [card, setCard] = useState<ContactCard | null>(null);
  const userId = session?.userId;
  const viewerId = activeProfile?.id;

  useFocusEffect(
    useCallback(() => {
      if (!userId || !viewerId) return;
      let live = true;
      getContactCard(userId, viewerId, profileId).then((c) => live && setCard(c));
      return () => {
        live = false;
      };
    }, [userId, viewerId, profileId]),
  );

  if (!card) return null;
  // Relation, then name and work, whichever are known: "Father · Murugan Subramaniam · Retired teacher".
  const who = [t(RELATION_LABEL[card.relation]), card.personName, card.work].filter(Boolean).join(' · ');
  return (
    <Card style={{ gap: space(2) }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: space(2) }}>
        <Ionicons name="call-outline" size={18} color={colors.primary} />
        <Text style={styles.title}>{t('Contact')}</Text>
      </View>
      <Text style={[styles.body, { fontFamily: fonts.semibold }]}>{who}</Text>
      {card.revealed && card.dial ? (
        <Pressable
          onPress={() => Linking.openURL(`tel:${card.dial}`)}
          accessibilityRole="link"
          accessibilityLabel={t('Call {name}', { name: card.personName || t(RELATION_LABEL[card.relation]) })}
          style={({ pressed }) => [
            { minHeight: 44, flexDirection: 'row', alignItems: 'center', gap: space(2) },
            pressed && { opacity: 0.7 },
          ]}
        >
          <Ionicons name="call" size={16} color={colors.primary} />
          <Text style={[styles.body, { color: colors.primary, fontFamily: fonts.semibold }]}>{card.phoneText}</Text>
        </Pressable>
      ) : (
        <View
          style={{ minHeight: 32, flexDirection: 'row', alignItems: 'center', gap: space(2) }}
          accessible
          accessibilityLabel={t('Number hidden until your invite is accepted')}
        >
          <Ionicons name="lock-closed" size={14} color={colors.muted} />
          <Text style={[styles.body, { color: colors.text, letterSpacing: 1 }]}>{card.phoneText}</Text>
        </View>
      )}
      <Text style={[styles.caption, { color: colors.muted }]}>
        {t(card.revealed ? 'Shared because both families said yes.' : 'Shown when your invite is accepted')}
      </Text>
    </Card>
  );
}
