import { FormScroll } from '@/components/FormScroll';
import { Redirect, useRouter } from 'expo-router';
import React, { useState } from 'react';
import { Alert, Text, TextInput, View } from 'react-native';
import { ChoiceChips } from '@/components/ChoiceChips';
import { Button, Card, Field, styles } from '@/components/ui';
import { colors, space } from '@/constants/theme';
import { acceptInvite, joinRelationFor, joinRelationsFor } from '@/services/family';
import { useSession } from '@/state/session';
import type { InviteRelation } from '@/types/domain';
import { joinFamilySchema } from '@/types/schemas';

const ABOUT_MAX = 600;

/**
 * Joining by a family invite: much shorter than the bride/groom's onboarding. We only ask the person's name,
 * who they are to the bride/groom, and a few lines about the bride/groom.
 */
export default function JoinScreen() {
  const router = useRouter();
  const { session, pendingInvite, refresh } = useSession();
  const [fullName, setFullName] = useState('');
  // Start from what the inviter picked (Father, Mother, Friend); Brother/Sister and Relative are narrowed down here.
  const invitedAs = pendingInvite?.invite.invitedAs ?? 'relative';
  const [relation, setRelation] = useState<InviteRelation | null>(joinRelationFor(invitedAs));
  const [about, setAbout] = useState('');
  const [saving, setSaving] = useState(false);

  if (!session) return null;
  if (!pendingInvite) return <Redirect href="/basics" />;

  const first = pendingInvite.profileName.split(' ')[0];
  const subject = pendingInvite.profileGender === 'female' ? 'she' : 'he';

  async function join() {
    const parsed = joinFamilySchema.safeParse({ fullName, relation, about });
    if (!parsed.success) {
      Alert.alert('Please check', parsed.error.issues[0]?.message ?? 'Some details are missing.');
      return;
    }
    setSaving(true);
    try {
      await acceptInvite(session!.userId, session!.identifier, pendingInvite!.invite.id, parsed.data);
      await refresh(); // the root gate moves them into the app
    } catch (e) {
      Alert.alert('Couldn’t join', e instanceof Error ? e.message : String(e));
      setSaving(false);
    }
  }

  return (
    <FormScroll
      contentContainerStyle={{ padding: space(5), gap: space(4) }}
      footer={<Button title={`Join ${first}’s family`} onPress={join} loading={saving} />}
    >
      <View style={{ gap: space(2) }}>
        <Text style={{ fontSize: 40 }}>👪</Text>
        <Text style={styles.h1}>Vanakkam!</Text>
        <Text style={styles.body}>
          {pendingInvite.invitedBySelf ? (
            <>
              <Text style={{ fontWeight: '700' }}>{pendingInvite.profileName}</Text> invited you to help find{' '}
              {pendingInvite.profileGender === 'female' ? 'her' : 'his'} life partner.
            </>
          ) : (
            <>
              {pendingInvite.invitedByName} invited you to help find a match for{' '}
              <Text style={{ fontWeight: '700' }}>{pendingInvite.profileName}</Text>.
            </>
          )}{' '}
          Just three quick things and you’re in.
        </Text>
      </View>

      <Card>
        <Field label="Your name" value={fullName} onChangeText={setFullName} placeholder="e.g. Saraswathi Raman" />
        <ChoiceChips
          label={`Who are you to ${first}?`}
          options={joinRelationsFor(invitedAs)}
          selected={relation ? [relation] : []}
          onToggle={(v) => setRelation(v as InviteRelation)}
        />
        <Text style={styles.label}>A few lines about {first}</Text>
        <TextInput
          value={about}
          onChangeText={setAbout}
          multiline
          maxLength={ABOUT_MAX}
          placeholder={`What should other families know about ${first}? What is ${subject} like at home, with family and friends?`}
          placeholderTextColor={colors.muted}
          style={[styles.input, { minHeight: 120, textAlignVertical: 'top' }]}
        />
        <Text style={styles.hint}>
          Shown on {first}’s profile to other families, with your name. {about.length}/{ABOUT_MAX}
        </Text>
      </Card>
      <Button
        title="This isn’t for me: create my own profile"
        variant="ghost"
        onPress={() => router.replace('/basics')}
      />
    </FormScroll>
  );
}
