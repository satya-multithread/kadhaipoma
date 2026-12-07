import { FEATURES } from '@/constants/features';
import React, { useEffect, useState } from 'react';
import { FormScroll } from '@/components/FormScroll';
import { Ionicons } from '@expo/vector-icons';
import * as Clipboard from 'expo-clipboard';
import { useRouter } from 'expo-router';
import { Alert, Platform, Pressable, Share, Text, View } from 'react-native';
import { ChoiceChips } from '@/components/ChoiceChips';
import { Button, Card, Field, styles } from '@/components/ui';
import { colors, radius, space } from '@/constants/theme';
import {
  INVITE_FOR,
  cancelInvite,
  createInvite,
  createInviteCode,
  inviteShareMessage,
  listInvites,
} from '@/services/family';
import { getFamilyLinks } from '@/services/profiles';
import { useSession } from '@/state/session';
import { useT } from '@/state/language';
import type { FamilyInvite, FamilyLink, InviteFor, SignInMethod } from '@/types/domain';

type Method = SignInMethod | 'code';

/**
 * Invite a family member or well-wisher to the profile: with a 6-character code to share (WhatsApp, a call), or by
 * phone or email. "Skip for now" is always there: inviting family is optional.
 */
export default function InviteFamilyScreen() {
  const router = useRouter();
  const t = useT();
  const { session, account, activeProfile } = useSession();
  const [method, setMethod] = useState<Method>(FEATURES.familyInviteCode ? 'code' : 'phone');
  const [code, setCode] = useState<FamilyInvite | null>(null);
  const [copied, setCopied] = useState(false);
  const [value, setValue] = useState('');
  const [sending, setSending] = useState(false);
  const [invites, setInvites] = useState<FamilyInvite[]>([]);
  const [family, setFamily] = useState<(FamilyLink & { guardianName: string })[]>([]);
  /** After saving: who it's for and how they'll sign in. Nothing is emailed or texted (yet); they join by signing in. */
  const [sentTo, setSentTo] = useState<{ who: string; method: SignInMethod } | null>(null);
  const [invitedAs, setInvitedAs] = useState<InviteFor | null>(null);
  /** Set when Send is tapped without picking who they are (docs/DESIGN.md: say what's missing). */
  const [askWho, setAskWho] = useState(false);

  const profileId = activeProfile?.id;
  useEffect(() => {
    if (!profileId) return;
    listInvites(profileId).then(setInvites);
    getFamilyLinks(profileId).then(setFamily);
  }, [profileId]);

  if (!session || !activeProfile) return null;
  const first = activeProfile.fullName.split(' ')[0];
  const self = activeProfile.candidateUserId === session.userId;

  async function makeCode() {
    if (!invitedAs) {
      setAskWho(true);
      return;
    }
    setSending(true);
    setCopied(false);
    try {
      const invite = await createInviteCode(session!.userId, activeProfile!.id, invitedAs);
      setCode(invite);
      setInvites(await listInvites(activeProfile!.id));
      setAskWho(false);
    } catch (e) {
      Alert.alert(t('Couldn’t make the code'), e instanceof Error ? t(e.message) : String(e));
    } finally {
      setSending(false);
    }
  }

  const message = (c: string) => inviteShareMessage(c, activeProfile!.fullName, account?.fullName ?? first, self);

  async function copy(c: string) {
    await Clipboard.setStringAsync(message(c));
    setCopied(true);
  }

  async function share(c: string) {
    try {
      await Share.share({ message: message(c) });
    } catch {
      // No share sheet (e.g. a desktop browser): copy instead, so it can be pasted into WhatsApp.
      await copy(c);
    }
  }

  async function send() {
    if (method === 'code') return makeCode();
    if (value.trim().length < 5) {
      const what = method === 'phone' ? 'their mobile number' : 'their email';
      if (Platform.OS !== 'web') Alert.alert('Add the contact', `Enter ${what} first.`);
      return;
    }
    if (!invitedAs) {
      setAskWho(true);
      if (Platform.OS !== 'web') Alert.alert('Who are they?', `Pick who they are to ${self ? 'you' : first}.`);
      return;
    }
    setSending(true);
    setSentTo(null);
    try {
      const invite = await createInvite(session!.userId, activeProfile!.id, method, value, invitedAs);
      setInvites(await listInvites(activeProfile!.id));
      setSentTo({ who: labelOf(invite.invitedAs), method: invite.method === 'phone' ? 'phone' : 'email' });
      setValue('');
      setInvitedAs(null);
      setAskWho(false);
    } catch (e) {
      Alert.alert(t('Couldn’t save the invite'), e instanceof Error ? e.message : String(e));
    } finally {
      setSending(false);
    }
  }

  async function cancel(id: string) {
    await cancelInvite(session!.userId, id);
    setInvites(await listInvites(activeProfile!.id));
  }

  return (
    <FormScroll contentContainerStyle={{ padding: space(4), gap: space(4) }}>
      <Text style={styles.body}>
        Invite parents, brothers and sisters, relatives or a close well-wisher to help with{' '}
        {self ? 'your' : `${first}’s`} match. They sign up in a minute: just their name, who they are to{' '}
        {self ? 'you' : first}, and a few lines about {self ? 'you' : first}.
      </Text>

      <Card>
        <View
          style={{
            flexDirection: 'row',
            gap: space(2),
            marginBottom: space(4),
          }}
        >
          {(FEATURES.familyInviteCode ? (['code', 'phone', 'email'] as const) : (['phone', 'email'] as const)).map((m) => (
            <Pressable
              key={m}
              onPress={() => {
                setMethod(m);
                setCode(null);
              }}
              accessibilityRole="button"
              accessibilityState={{ selected: method === m }}
              style={{
                flex: 1,
                paddingVertical: space(2.5),
                borderRadius: radius.sm,
                alignItems: 'center',
                backgroundColor: method === m ? colors.primary : colors.surface,
                borderWidth: 1,
                borderColor: method === m ? colors.primary : colors.border,
              }}
            >
              <Text
                style={{
                  fontWeight: '700',
                  textAlign: 'center',
                  color: method === m ? '#fff' : colors.text,
                }}
              >
                {m === 'code' ? t('Code') : m === 'phone' ? t('Mobile') : t('Email')}
              </Text>
            </Pressable>
          ))}
        </View>
        {method !== 'code' && (
          <Field
            label={method === 'phone' ? 'Their mobile number' : 'Their email'}
            value={value}
            onChangeText={setValue}
            placeholder={method === 'phone' ? '98765 43210' : 'name@example.com'}
            returnKeyType="done"
            keyboardType={method === 'phone' ? 'phone-pad' : 'email-address'}
            autoCapitalize="none"
            hint={
              method === 'phone'
                ? t('Indian mobile number. They join by signing in to Kadhaipoma with it.')
                : t('They join by signing in to Kadhaipoma with this email.')
            }
          />
        )}
        <ChoiceChips
          label={`Who are they to ${self ? 'you' : first}?`}
          options={INVITE_FOR.filter((o) => o.value !== 'candidate' || !activeProfile.candidateUserId).map((o) =>
            o.value === 'candidate'
              ? { ...o, label: t(activeProfile.gender === 'female' ? '{name} (the bride)' : '{name} (the groom)', { name: first }) }
              : o,
          )}
          selected={invitedAs ? [invitedAs] : []}
          onToggle={(v) => {
            setInvitedAs(v as InviteFor);
            setAskWho(false);
          }}
        />
        {askWho && (
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: space(1.5), marginBottom: space(3) }}>
            <Ionicons name="alert-circle" size={16} color={colors.danger} />
            <Text style={{ flex: 1, color: colors.danger, fontSize: 13, fontWeight: '600' }}>
              Pick one so they join with the right relationship.
            </Text>
          </View>
        )}
        {method === 'code' ? (
          code?.code ? (
            <View style={{ gap: space(3) }}>
              <View
                style={{
                  alignItems: 'center',
                  gap: space(1),
                  paddingVertical: space(3),
                  borderRadius: radius.md,
                  backgroundColor: colors.accentSoft,
                }}
              >
                <Text style={[styles.caption, { color: colors.accentInk }]}>
                  {t('Invite code for {who}', { who: t(labelOf(code.invitedAs)) })}
                </Text>
                <Text
                  selectable
                  style={{ fontSize: 32, fontWeight: '800', letterSpacing: 6, color: colors.text }}
                  accessibilityLabel={code.code.split('').join(' ')}
                >
                  {code.code}
                </Text>
                <Text style={[styles.caption, { color: colors.muted }]}>
                  {t('Works once, until {date}', { date: dayText(code.expiresAt) })}
                </Text>
              </View>
              <View style={{ flexDirection: 'row', gap: space(3) }}>
                <Button
                  title={t('Copy')}
                  icon="copy-outline"
                  variant="secondary"
                  onPress={() => copy(code.code!)}
                  style={{ flex: 1 }}
                />
                <Button
                  title={t('Share')}
                  icon="share-social-outline"
                  onPress={() => share(code.code!)}
                  style={{ flex: 1 }}
                />
              </View>
              {copied && (
                <Text style={[styles.muted, { color: colors.success, textAlign: 'center' }]}>
                  {t('Copied. Paste it into WhatsApp or a message.')}
                </Text>
              )}
              <Text style={styles.hint}>{t('They install Kadhaipoma, sign in and tap “Got an invite code from family?”.')}</Text>
            </View>
          ) : (
            <Button title={t('Make a code')} onPress={makeCode} loading={sending} icon="key-outline" />
          )
        ) : (
          <Button title={t('Save invite')} onPress={send} loading={sending} icon="person-add-outline" />
        )}
        {sentTo && (
          <Text style={[styles.muted, { marginTop: space(3), color: colors.success }]}>
            {t(
              sentTo.method === 'phone'
                ? '✓ Invite saved for {who}. Ask them to sign in to Kadhaipoma with this mobile number, and they’ll join the family.'
                : '✓ Invite saved for {who}. Ask them to sign in to Kadhaipoma with this email, and they’ll join the family.',
              { who: t(sentTo.who) },
            )}
          </Text>
        )}
      </Card>

      {invites.length > 0 && (
        <View style={{ gap: space(2) }}>
          <Text style={styles.h2}>Waiting to join</Text>
          {invites.map((i) => (
            <Card
              key={i.id}
              style={{
                flexDirection: 'row',
                alignItems: 'center',
                gap: space(3),
              }}
            >
              <View style={{ flex: 1 }}>
                <Text style={[styles.body, { fontWeight: '700' }]}>{labelOf(i.invitedAs)}</Text>
                <Text style={styles.muted}>
                  {i.method === 'code'
                    ? t('Code {code} · until {date}', { code: i.code ?? '', date: dayText(i.expiresAt) })
                    : shown(i)}
                </Text>
              </View>
              <Pressable
                onPress={() => cancel(i.id)}
                accessibilityRole="button"
                accessibilityLabel={`Cancel the invite to ${i.code ?? i.identifier}`}
                hitSlop={12}
              >
                <Text style={{ color: colors.primary, fontWeight: '700' }}>Cancel</Text>
              </Pressable>
            </Card>
          ))}
        </View>
      )}

      {family.length > 0 && (
        <View style={{ gap: space(2) }}>
          <Text style={styles.h2}>Already here</Text>
          {family.map((f) => (
            <Text key={f.id} style={styles.body}>
              {f.guardianName} · {f.relationshipLabel ?? f.relationship}
            </Text>
          ))}
        </View>
      )}

      <Button title={t('Skip for now')} variant="ghost" onPress={() => router.back()} />
    </FormScroll>
  );
}

/** "14 Dec", for when a code stops working. */
function dayText(iso?: string) {
  if (!iso) return '';
  return new Date(iso).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' });
}

function labelOf(v: InviteFor | undefined) {
  if (v === 'candidate') return 'The bride/groom';
  return INVITE_FOR.find((r) => r.value === v)?.label ?? 'Family';
}

function shown(i: FamilyInvite) {
  return i.method === 'phone' ? `+91 ${i.identifier.slice(3, 8)} ${i.identifier.slice(8)}` : i.identifier;
}
