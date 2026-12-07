import { LanguageToggle } from '@/components/LanguageToggle';
import { FormScroll } from '@/components/FormScroll';
import { Redirect, Stack, useRouter } from 'expo-router';
import { FEATURES } from '@/constants/features';
import { Ionicons } from '@expo/vector-icons';
import React, { useState } from 'react';
import { Alert, Text, TextInput, View } from 'react-native';
import { ChoiceChips } from '@/components/ChoiceChips';
import { Button, Card, Field, styles } from '@/components/ui';
import { colors, space } from '@/constants/theme';
import { CODE_LENGTH, acceptInvite, claimOwnProfile, joinRelationFor, joinRelationsFor, normaliseCode } from '@/services/family';
import { useSession } from '@/state/session';
import type { InviteRelation } from '@/types/domain';
import { joinFamilySchema } from '@/types/schemas';
import { useT } from '@/state/language';

const ABOUT_MAX = 600;

/**
 * Joining by a family invite: much shorter than the bride/groom's onboarding. We only ask the person's name,
 * who they are to the bride/groom, and a few lines about the bride/groom.
 */
export default function JoinScreen() {
  const router = useRouter();
  const { session, pendingInvite, refresh } = useSession();
  const t = useT();
  const [fullName, setFullName] = useState('');
  // Start from what the inviter picked (Father, Mother, Friend); Brother/Sister and Relative are narrowed down here.
  const invitedAs = pendingInvite?.invite.invitedAs ?? 'relative';
  const [relation, setRelation] = useState<InviteRelation | null>(joinRelationFor(invitedAs));
  const [about, setAbout] = useState('');
  const [saving, setSaving] = useState(false);

  if (!session) return null;
  if (!pendingInvite) return FEATURES.familyInviteCode ? <CodeEntry /> : <Redirect href="/basics" />;

  const first = pendingInvite.profileName.split(' ')[0];
  if (pendingInvite.invite.invitedAs === 'candidate') return <ClaimProfile />;

  async function join() {
    const parsed = joinFamilySchema.safeParse({ fullName, relation, about });
    if (!parsed.success) {
      Alert.alert(t('Please check'), t(parsed.error.issues[0]?.message ?? 'Some details are missing.'));
      return;
    }
    setSaving(true);
    try {
      await acceptInvite(session!.userId, session!.identifier, pendingInvite!.invite.id, parsed.data);
      await refresh(); // the root gate moves them into the app
    } catch (e) {
      Alert.alert(t('Couldn’t join'), e instanceof Error ? t(e.message) : String(e));
      setSaving(false);
    }
  }

  return (
    <FormScroll
      contentContainerStyle={{ padding: space(5), gap: space(4) }}
      footer={<Button title={t('Join {name}’s family', { name: first })} onPress={join} loading={saving} />}
    >
      <View style={{ gap: space(2) }}>
        <LanguageToggle />
        <Text style={{ fontSize: 40 }}>👪</Text>
        <Text style={styles.h1}>{t('Vanakkam!')}</Text>
        <Text style={styles.body}>
          {pendingInvite.invitedBySelf
            ? t(
                pendingInvite.profileGender === 'female'
                  ? '{name} invited you to help find her life partner.'
                  : '{name} invited you to help find his life partner.',
                { name: pendingInvite.profileName },
              )
            : t('{inviter} invited you to help find a match for {name}.', {
                inviter: pendingInvite.invitedByName,
                name: pendingInvite.profileName,
              })}{' '}
          {t('Just three quick things and you’re in.')}
        </Text>
      </View>

      <Card>
        <Field
          label={t('Your name')}
          value={fullName}
          onChangeText={setFullName}
          placeholder={t('e.g. Saraswathi Raman')}
        />
        <ChoiceChips
          label={t('Who are you to {name}?', { name: first })}
          options={joinRelationsFor(invitedAs).map((o) => ({ ...o, label: t(o.label) }))}
          selected={relation ? [relation] : []}
          onToggle={(v) => setRelation(v as InviteRelation)}
        />
        <Text style={styles.label}>{t('A few lines about {name}', { name: first })}</Text>
        <TextInput
          value={about}
          onChangeText={setAbout}
          multiline
          maxLength={ABOUT_MAX}
          placeholder={t(
            'What should other families know about {name}? What are they like at home, with family and friends?',
            { name: first },
          )}
          placeholderTextColor={colors.muted}
          style={[styles.input, { minHeight: 120, textAlignVertical: 'top' }]}
        />
        <Text style={styles.hint}>
          {t('Shown on {name}’s profile to other families, with your name.', { name: first })} {about.length}/
          {ABOUT_MAX}
        </Text>
      </Card>
      <Button
        title={t('This isn’t for me: create my own profile')}
        variant="ghost"
        onPress={() => router.replace('/basics')}
      />
    </FormScroll>
  );
}

/**
 * The bride/groom joining the profile their family started: confirm the name and take it over. From then on they
 * send and answer invites; the family keeps browsing and suggesting.
 */
function ClaimProfile() {
  const router = useRouter();
  const { session, pendingInvite, refresh } = useSession();
  const t = useT();
  const [fullName, setFullName] = useState(pendingInvite?.profileName ?? '');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  if (!session || !pendingInvite) return null;

  async function claim() {
    setSaving(true);
    setError(null);
    try {
      await claimOwnProfile(session!.userId, session!.identifier, pendingInvite!.invite.id, fullName);
      await refresh(); // the root gate moves them into the app, on their own profile
    } catch (e) {
      setError(t(e instanceof Error ? e.message : String(e)));
      setSaving(false);
    }
  }

  return (
    <FormScroll
      contentContainerStyle={{ padding: space(5), gap: space(4) }}
      footer={<Button title={t('Open my profile')} onPress={claim} loading={saving} />}
    >
      <Stack.Screen options={{ title: t('Your profile') }} />
      <View style={{ gap: space(2) }}>
        <LanguageToggle />
        <Text style={styles.h1}>{t('Vanakkam!')}</Text>
        <Text style={styles.body}>
          {t('{inviter} has started your profile on Kadhaipoma.', { inviter: pendingInvite.invitedByName })}{' '}
          {t('Once you join, you send and answer invites yourself. Your family can still look and suggest matches.')}
        </Text>
      </View>
      <Card>
        <Field label={t('Your name')} value={fullName} onChangeText={setFullName} />
        {error ? <Text style={{ color: colors.danger, fontSize: 14 }}>{error}</Text> : null}
      </Card>
      <Button
        title={t('This isn’t for me: create my own profile')}
        variant="ghost"
        onPress={() => router.replace('/basics')}
      />
    </FormScroll>
  );
}

/**
 * Joining with a 6-character code someone shared (WhatsApp, a call). "Skip for now" is always there: without a
 * code they simply create their own profile.
 */
function CodeEntry() {
  const router = useRouter();
  const { redeemCode } = useSession();
  const t = useT();
  const [code, setCode] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [checking, setChecking] = useState(false);

  async function check() {
    setChecking(true);
    setError(null);
    try {
      await redeemCode(code); // the join form above takes over once the invite is found
    } catch (e) {
      setError(t(e instanceof Error ? e.message : String(e)));
    } finally {
      setChecking(false);
    }
  }

  return (
    <FormScroll
      contentContainerStyle={{ padding: space(5), gap: space(4) }}
      footer={
        <View style={{ gap: space(2) }}>
          <Button
            title={t('Use this code')}
            onPress={check}
            loading={checking}
            disabled={normaliseCode(code).length !== CODE_LENGTH}
          />
          <Button title={t('Skip for now')} variant="ghost" onPress={() => router.replace('/basics')} />
        </View>
      }
    >
      <LanguageToggle />
      <Text style={styles.h1}>{t('Join with a code')}</Text>
      <Text style={styles.body}>
        {t(
          'Did your family send you a 6-character code? Enter it to join their profile. No code? Skip and create your own.',
        )}
      </Text>
      <Card>
        <Field
          label={t('Invite code')}
          value={code}
          onChangeText={(v) => {
            setCode(v.toUpperCase());
            setError(null);
          }}
          placeholder="K7MP4Q"
          autoCapitalize="characters"
          autoCorrect={false}
          maxLength={9}
          returnKeyType="done"
          onSubmitEditing={check}
          style={[styles.input, { fontSize: 22, letterSpacing: 4, fontWeight: '700', textAlign: 'center' }]}
        />
        {error && (
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: space(1.5) }} accessibilityRole="alert">
            <Ionicons name="alert-circle" size={16} color={colors.danger} />
            <Text style={{ flex: 1, color: colors.danger, fontSize: 14, fontWeight: '600' }}>{error}</Text>
          </View>
        )}
      </Card>
    </FormScroll>
  );
}
