import { Ionicons } from '@expo/vector-icons';
import { useFocusEffect, useRouter } from 'expo-router';
import React, { useCallback, useState } from 'react';
import { Alert, Linking, Pressable, StyleSheet, Text, View } from 'react-native';
import { colors, radius, space } from '@/constants/theme';
import { getSharedContact } from '@/services/contacts';
import { canTalk, listMessages } from '@/services/conversations';
import { timeAgo } from '@/services/notifications';
import { useFinishFirst } from '@/state/finishFirst';
import { useT } from '@/state/language';
import { useSession } from '@/state/session';
import { useShortlist } from '@/state/shortlist';
import type { ContactDetails, ContactRelation, ConversationMessage, MatchProfile } from '@/types/domain';
import { Button, Card, styles } from './ui';

/**
 * The bottom of another family's profile: where things stand between the two families.
 *   - nothing yet: "Kadhaipoma?" (invite their family to talk);
 *   - they invited us: their words, with Accept / Not now;
 *   - we invited them: waiting;
 *   - accepted: the conversation, which lives only here (founder, 2026-12-06).
 */
export function InvitePanel({ m }: { m: MatchProfile }) {
  const t = useT();
  const list = useShortlist();
  const finishFirst = useFinishFirst();
  const state = list.inviteState(m.id);
  const first = m.name.split(' ')[0];

  if (state === 'accepted') {
    return (
      <View style={{ gap: space(4) }}>
        <SharedContact m={m} />
        <ConversationPreview m={m} />
      </View>
    );
  }
  if (state === 'received') return <ReceivedInvite m={m} />;
  if (state === 'sent') {
    return (
      <Card style={{ backgroundColor: colors.successSoft, borderColor: colors.successSoft, gap: space(1) }}>
        <Text style={[styles.body, { color: colors.success, fontWeight: '700' }]}>✓ {t('Invite sent')}</Text>
        <Text style={styles.muted}>{t('Waiting for {name}’s family to reply.', { name: first })}</Text>
      </Card>
    );
  }
  if (!list.decide) return null;
  if (!list.decide.allowed) {
    const to = list.suggestTo;
    if (!to)
      return <Text style={[styles.muted, { textAlign: 'center' }]}>{t(list.decide.reason, list.decide.params)}</Text>;
    const suggested = !!list.suggestedBy[m.id];
    return (
      <View style={{ gap: space(2) }}>
        {suggested ? (
          <Card style={{ backgroundColor: colors.successSoft, borderColor: colors.successSoft }}>
            <Text style={[styles.body, { color: colors.success, fontWeight: '700', textAlign: 'center' }]}>
              ✓ {to.who === 'candidate' ? t('Suggested to {name}', { name: to.name }) : t('Suggested to the family')}
            </Text>
          </Card>
        ) : (
          <Button
            title={to.who === 'candidate' ? t('Suggest to {name}', { name: to.name }) : t('Suggest to the family')}
            icon="sparkles-outline"
            variant="secondary"
            onPress={() => list.suggest(m.id)}
          />
        )}
        <Text style={[styles.caption, { textAlign: 'center', color: colors.muted }]}>
          {to.who === 'candidate' ? t('Only {name} sends invites', { name: to.name }) : t('The family sends invites')}
        </Text>
      </View>
    );
  }
  return (
    <View style={{ gap: space(2) }}>
      <Button title={t('Kadhaipoma?')} icon="chatbubbles" onPress={() => finishFirst.go(`/interest/${m.id}`)} />
      <Text style={[styles.caption, { textAlign: 'center', color: colors.muted }]}>
        {t('Invite their family to talk')}
      </Text>
    </View>
  );
}

function ReceivedInvite({ m }: { m: MatchProfile }) {
  const t = useT();
  const list = useShortlist();
  const [busy, setBusy] = useState<'yes' | 'no' | null>(null);
  const invite = list.received.find((i) => i.fromProfileId === m.id && i.status === 'pending');
  if (!invite) return null;

  async function answer(accept: boolean) {
    if (!invite) return;
    setBusy(accept ? 'yes' : 'no');
    try {
      await list.respond(invite.id, accept);
    } catch (e) {
      Alert.alert(t('Couldn’t do that'), e instanceof Error ? t(e.message) : String(e));
    } finally {
      setBusy(null);
    }
  }

  return (
    <Card style={{ gap: space(3), borderColor: colors.accent, backgroundColor: colors.accentSoft }}>
      <Text style={styles.h2}>{t('{name}’s family would like to talk', { name: m.name.split(' ')[0] })}</Text>
      <Text style={[styles.caption, { color: colors.accentInk, fontWeight: '700' }]}>{t(invite.reason)}</Text>
      {invite.note ? <Text style={styles.body}>“{invite.note}”</Text> : null}
      {list.decide?.allowed ? (
        <View style={{ flexDirection: 'row', gap: space(3) }}>
          <Button
            title={t('Not now')}
            variant="secondary"
            onPress={() => answer(false)}
            loading={busy === 'no'}
            disabled={busy != null}
            style={{ flex: 1 }}
          />
          <Button
            title={t('Accept')}
            icon="checkmark"
            onPress={() => answer(true)}
            loading={busy === 'yes'}
            disabled={busy != null}
            style={{ flex: 1.3 }}
          />
        </View>
      ) : list.decide ? (
        <Text style={styles.muted}>{t(list.decide.reason, list.decide.params)}</Text>
      ) : null}
    </Card>
  );
}

const RELATION_LABEL: Record<ContactRelation, string> = {
  self: 'The bride/groom',
  father: 'Father',
  mother: 'Mother',
  sibling: 'Brother / Sister',
  relative: 'Relative',
};

/**
 * The other family's contact details, once the invite is accepted (both directions). The service returns nothing
 * before that, so this card can't show them early even by mistake.
 */
function SharedContact({ m }: { m: MatchProfile }) {
  const t = useT();
  const { session, activeProfile } = useSession();
  const [contact, setContact] = useState<ContactDetails | null>(null);
  const userId = session?.userId;
  const viewerId = activeProfile?.id;

  useFocusEffect(
    useCallback(() => {
      if (!userId || !viewerId) return;
      let live = true;
      getSharedContact(userId, viewerId, m.id).then((c) => live && setContact(c));
      return () => {
        live = false;
      };
    }, [userId, viewerId, m.id]),
  );

  if (!contact) return null;
  const phoneText = contact.phone ? `+91 ${contact.phone.slice(0, 5)} ${contact.phone.slice(5)}` : null;
  return (
    <Card style={{ gap: space(2) }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: space(2) }}>
        <Ionicons name="call-outline" size={18} color={colors.primary} />
        <Text style={styles.h2}>{t('Contact')}</Text>
      </View>
      <Text style={[styles.body, { fontWeight: '700' }]}>
        {contact.personName} · {t(RELATION_LABEL[contact.relation])}
      </Text>
      {phoneText && (
        <Pressable
          onPress={() => Linking.openURL(`tel:+91${contact.phone}`)}
          accessibilityRole="link"
          accessibilityLabel={t('Call {name}', { name: contact.personName })}
          style={{ minHeight: 44, flexDirection: 'row', alignItems: 'center', gap: space(2) }}
        >
          <Ionicons name="call" size={16} color={colors.primary} />
          <Text style={[styles.body, { color: colors.primary, fontWeight: '600' }]}>{phoneText}</Text>
        </Pressable>
      )}
      {contact.email && (
        <Pressable
          onPress={() => Linking.openURL(`mailto:${contact.email}`)}
          accessibilityRole="link"
          style={{ minHeight: 44, flexDirection: 'row', alignItems: 'center', gap: space(2) }}
        >
          <Ionicons name="mail" size={16} color={colors.primary} />
          <Text style={[styles.body, { color: colors.primary, fontWeight: '600' }]}>{contact.email}</Text>
        </Pressable>
      )}
      <Text style={[styles.caption, { color: colors.muted }]}>{t('Shared because both families said yes.')}</Text>
    </Card>
  );
}

/** The latest messages and a way into the conversation, for families whose invite is accepted. */
function ConversationPreview({ m }: { m: MatchProfile }) {
  const t = useT();
  const router = useRouter();
  const { session, activeProfile } = useSession();
  const [allowed, setAllowed] = useState<boolean | null>(null);
  const [latest, setLatest] = useState<ConversationMessage[]>([]);
  const first = m.name.split(' ')[0];

  // Reload whenever the profile comes back into view (e.g. after writing in the conversation).
  useFocusEffect(
    useCallback(() => {
      const userId = session?.userId;
      const mine = activeProfile?.id;
      if (!userId || !mine) return;
      let live = true;
      canTalk(userId, mine, m.id).then(async (ok) => {
        if (!live) return;
        setAllowed(ok);
        if (ok) {
          const all = await listMessages(userId, mine, m.id);
          if (live) setLatest(all.slice(-2));
        }
      });
      return () => {
        live = false;
      };
    }, [session?.userId, activeProfile?.id, m.id]),
  );

  return (
    <Card style={{ gap: space(3) }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: space(2) }}>
        <Ionicons name="chatbubbles" size={20} color={colors.primary} />
        <Text style={[styles.h2, { flex: 1 }]}>{t('Conversation')}</Text>
        <Text style={[styles.caption, { color: colors.success, fontWeight: '700' }]}>✓ {t('Accepted')}</Text>
      </View>
      {allowed === false ? (
        <Text style={styles.muted}>{t('Only the family can see this conversation.')}</Text>
      ) : (
        <>
          {latest.length === 0 ? (
            <Text style={styles.muted}>{t('Say hello to {name}’s family.', { name: first })}</Text>
          ) : (
            latest.map((msg) => (
              <View key={msg.id} style={s.line}>
                <Text style={[styles.caption, { color: colors.muted }]}>
                  {msg.authorName} ({t(msg.authorLabel)}) · {t(timeAgo(msg.createdAt))}
                </Text>
                <Text style={styles.body} numberOfLines={2}>
                  {msg.text}
                </Text>
              </View>
            ))
          )}
          <Pressable
            onPress={() => router.push({ pathname: '/conversation/[id]', params: { id: m.id } })}
            accessibilityRole="button"
            style={({ pressed }) => [s.open, pressed && { opacity: 0.85 }]}
          >
            <Text style={s.openText}>{t('Open conversation')}</Text>
            <Ionicons name="arrow-forward" size={18} color="#fff" />
          </Pressable>
        </>
      )}
    </Card>
  );
}

const s = StyleSheet.create({
  line: {
    gap: space(0.5),
    paddingLeft: space(3),
    borderLeftWidth: 2,
    borderLeftColor: colors.border,
  },
  open: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: space(2),
    minHeight: 52,
    borderRadius: radius.pill,
    backgroundColor: colors.primary,
  },
  openText: { color: '#fff', fontSize: 16, fontWeight: '700' },
});
