import React, { useEffect, useState } from 'react';
import { FormScroll } from '@/components/FormScroll';
import { Alert, Pressable, Text, View } from 'react-native';
import { Button, Card, Field, styles } from '@/components/ui';
import { colors, radius, space } from '@/constants/theme';
import { USE_MOCKS } from '@/services/config';
import { cancelInvite, createInvite, listInvites } from '@/services/family';
import { getFamilyLinks } from '@/services/profiles';
import { useSession } from '@/state/session';
import type { FamilyInvite, FamilyLink, SignInMethod } from '@/types/domain';

/** Invite a family member or well-wisher to the profile by phone or email. */
export default function InviteFamilyScreen() {
  const { session, activeProfile } = useSession();
  const [method, setMethod] = useState<SignInMethod>('phone');
  const [value, setValue] = useState('');
  const [sending, setSending] = useState(false);
  const [invites, setInvites] = useState<FamilyInvite[]>([]);
  const [family, setFamily] = useState<(FamilyLink & { guardianName: string })[]>([]);
  const [sentTo, setSentTo] = useState<string | null>(null);

  const profileId = activeProfile?.id;
  useEffect(() => {
    if (!profileId) return;
    listInvites(profileId).then(setInvites);
    getFamilyLinks(profileId).then(setFamily);
  }, [profileId]);

  if (!session || !activeProfile) return null;
  const first = activeProfile.fullName.split(' ')[0];
  const self = activeProfile.candidateUserId === session.userId;

  async function send() {
    setSending(true);
    setSentTo(null);
    try {
      const invite = await createInvite(session!.userId, activeProfile!.id, method, value);
      setInvites(await listInvites(activeProfile!.id));
      setSentTo(shown(invite));
      setValue('');
    } catch (e) {
      Alert.alert('Couldn’t send the invite', e instanceof Error ? e.message : String(e));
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
          {(['phone', 'email'] as const).map((m) => (
            <Pressable
              key={m}
              onPress={() => setMethod(m)}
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
                  color: method === m ? '#fff' : colors.text,
                }}
              >
                {m === 'phone' ? 'Mobile number' : 'Email'}
              </Text>
            </Pressable>
          ))}
        </View>
        <Field
          label={method === 'phone' ? 'Their mobile number' : 'Their email'}
          value={value}
          onChangeText={setValue}
          placeholder={method === 'phone' ? '98765 43210' : 'name@example.com'}
          returnKeyType="send"
          onSubmitEditing={() => value.trim().length >= 5 && send()}
          keyboardType={method === 'phone' ? 'phone-pad' : 'email-address'}
          autoCapitalize="none"
          hint={
            method === 'phone'
              ? 'Indian mobile number. We’ll send them an SMS with a link.'
              : 'We’ll email them a link.'
          }
        />
        <Button title="Send invite" onPress={send} loading={sending} disabled={value.trim().length < 5} />
        {sentTo && (
          <Text style={[styles.muted, { marginTop: space(3), color: colors.success }]}>
            ✓ Invite ready for {sentTo}. When they sign in with it, they’ll join {self ? 'your' : `${first}’s`} family
            here.
            {USE_MOCKS ? ' (Demo: no SMS or email is actually sent.)' : ''}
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
              <Text style={[styles.body, { flex: 1 }]}>{shown(i)}</Text>
              <Pressable onPress={() => cancel(i.id)} accessibilityRole="button" hitSlop={8}>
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
    </FormScroll>
  );
}

function shown(i: FamilyInvite) {
  return i.method === 'phone' ? `+91 ${i.identifier.slice(3, 8)} ${i.identifier.slice(8)}` : i.identifier;
}
