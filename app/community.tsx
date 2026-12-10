import { Ionicons } from '@expo/vector-icons';
import { useLocalSearchParams, useRouter } from 'expo-router';
import React, { useState } from 'react';
import { Alert, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { ChoiceChips } from '@/components/ChoiceChips';
import { LanguageToggle } from '@/components/LanguageToggle';
import { Button, styles as ui } from '@/components/ui';
import { colors, fonts, radius, space } from '@/constants/theme';
import { SERVED_RELIGIONS, communityState, joinCommunityWaitlist } from '@/services/community';
import { RELIGIONS } from '@/services/onboardingScript';
import { deleteAccount, setReligion } from '@/services/profiles';
import { useLanguage } from '@/state/language';
import { useSession } from '@/state/session';

type Mode = 'new' | 'ask' | 'paused';

/**
 * "We haven't launched for your community yet" (founder, 2026-12-10; services/community.ts). Kadhaipoma serves
 * Hindu, Jain, Sikh and Buddhist families for now. This screen is the only one shown when:
 *   new    → someone signing up picked another religion (from app/(onboarding)/basics.tsx): no profile was made;
 *   paused → a profile already has another religion (testers from before this rule): it's hidden, not deleted;
 *   ask    → a profile made before religion was asked at sign-up: one question first, then the app carries on.
 * The root gate (app/_layout.tsx) sends 'paused' and 'ask' here on every launch. The wording must stay warm and
 * never read as a judgement on any faith or on marriages across religions.
 */
export default function CommunityScreen() {
  const router = useRouter();
  const { religion: picked } = useLocalSearchParams<{ religion?: string }>();
  const { session, activeProfile, refresh, signOut } = useSession();
  const { lang, t } = useLanguage();
  const state = communityState(activeProfile);
  const mode: Mode = !activeProfile ? 'new' : state === 'ask' ? 'ask' : 'paused';
  const religion = (mode === 'new' ? picked : activeProfile?.religion) || 'Other';

  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notified, setNotified] = useState(false);
  const [fixing, setFixing] = useState(false);

  async function run(what: string, fn: () => Promise<void>) {
    setBusy(what);
    setError(null);
    try {
      await fn();
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(null);
    }
  }

  /** Saves the religion for an existing profile; a served one opens the app again. */
  const choose = (r: string) =>
    run('religion', async () => {
      if (!session || !activeProfile) return;
      await setReligion(session.userId, activeProfile.id, r);
      await refresh();
      if (communityState({ religion: r }) === 'open') router.replace('/');
      setFixing(false);
    });

  const keepUpdated = () =>
    run('notify', async () => {
      if (!session) return;
      await joinCommunityWaitlist(session.userId, religion, lang);
      setNotified(true);
    });

  const confirmDelete = () =>
    Alert.alert(
      t('Delete your account?'),
      t('This removes your account and the profile you run, with its matches and conversations. It can’t be undone.'),
      [
        { text: t('Cancel'), style: 'cancel' },
        {
          text: t('Delete'),
          style: 'destructive',
          onPress: () =>
            run('delete', async () => {
              if (!session) return;
              await deleteAccount(session.userId);
              await signOut();
            }),
        },
      ],
    );

  if (mode === 'ask') {
    return (
      <Page>
        <View style={s.icon}>
          <Ionicons name="people-outline" size={28} color={colors.primary} />
        </View>
        <Text style={ui.h1} accessibilityRole="header">
          {t('One quick question')}
        </Text>
        <Text style={ui.body}>
          {t(
            'Kadhaipoma currently serves Hindu, Jain, Sikh and Buddhist families of every caste. Which religion does the family follow?',
          )}
        </Text>
        <ChoiceChips
          label={t('Religion')}
          options={RELIGIONS.map((r) => ({ value: r, label: t(r) }))}
          selected={[]}
          onToggle={choose}
        />
        {error ? <Text style={s.error}>{t(error)}</Text> : null}
      </Page>
    );
  }

  const isNew = mode === 'new';
  return (
    <Page
      footer={
        <View style={{ gap: space(2) }}>
          {error ? <Text style={s.error}>{t(error)}</Text> : null}
          {notified ? (
            <View style={s.thanks}>
              <Ionicons name="checkmark-circle" size={20} color={colors.success} />
              <Text style={s.thanksText}>
                {t('Thank you. We’ll let you know when Kadhaipoma opens for your community.')}
              </Text>
            </View>
          ) : (
            <Button title={t('Keep me updated')} onPress={keepUpdated} loading={busy === 'notify'} />
          )}
          {isNew ? (
            <Button title={t('I picked the wrong religion')} variant="secondary" onPress={() => router.back()} />
          ) : (
            <Button
              title={t('Delete my account')}
              variant="secondary"
              onPress={confirmDelete}
              loading={busy === 'delete'}
            />
          )}
          <Pressable onPress={signOut} accessibilityRole="button" hitSlop={6} style={s.link}>
            <Text style={s.linkText}>{t('Sign out')}</Text>
          </Pressable>
        </View>
      }
    >
      <View style={s.icon}>
        <Ionicons name="flower-outline" size={28} color={colors.accent} />
      </View>
      <Text style={ui.h1} accessibilityRole="header">
        {isNew ? t('We haven’t launched for your community yet') : t('Kadhaipoma is now for Hindu, Jain, Sikh and Buddhist families')}
      </Text>
      <Text style={ui.body}>
        {isNew
          ? t(
              'Thank you for your interest in Kadhaipoma. For now we serve Hindu, Jain, Sikh and Buddhist families only, so we can’t create this profile yet.',
            )
          : t(
              'Thank you for testing Kadhaipoma with us. We’ve decided to focus on Hindu, Jain, Sikh and Buddhist families for now, so we’ve paused your profile. It’s hidden from everyone, and nothing more will be shared.',
            )}
      </Text>
      <Text style={ui.muted}>
        {isNew
          ? t(
              'This isn’t a judgement on any faith. We simply want to serve these families well before we grow. We plan to welcome more communities in the coming years, and we’d be glad to tell you when we do.',
            )
          : t(
              'This isn’t a judgement on any faith. We hope to welcome more communities in the coming years, and we’d be glad to tell you when we do.',
            )}
      </Text>

      {!isNew ? (
        fixing ? (
          <View style={s.fix}>
            <ChoiceChips
              label={t('Which religion does the family follow?')}
              options={SERVED_RELIGIONS.map((r) => ({ value: r, label: t(r) }))}
              selected={[]}
              onToggle={choose}
            />
          </View>
        ) : (
          <Pressable onPress={() => setFixing(true)} accessibilityRole="button" hitSlop={6} style={s.link}>
            <Text style={s.linkText}>{t('My religion is listed wrongly')}</Text>
          </Pressable>
        )
      ) : null}
    </Page>
  );
}

function Page({ children, footer }: { children: React.ReactNode; footer?: React.ReactNode }) {
  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.surface }}>
      <ScrollView contentContainerStyle={s.page}>
        <View style={{ flexDirection: 'row', justifyContent: 'flex-end' }}>
          <LanguageToggle />
        </View>
        {children}
      </ScrollView>
      {footer ? <View style={s.footer}>{footer}</View> : null}
    </SafeAreaView>
  );
}

const s = StyleSheet.create({
  page: { padding: space(6), paddingTop: space(4), gap: space(4) },
  icon: {
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: colors.accentSoft,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: space(4),
  },
  fix: { padding: space(4), borderRadius: radius.md, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.bg },
  footer: {
    paddingHorizontal: space(6),
    paddingTop: space(3),
    paddingBottom: space(4),
    borderTopWidth: 1,
    borderTopColor: colors.border,
    backgroundColor: colors.surface,
  },
  thanks: {
    flexDirection: 'row',
    gap: space(2),
    alignItems: 'flex-start',
    padding: space(3),
    borderRadius: radius.sm,
    backgroundColor: colors.successSoft,
  },
  thanksText: { flex: 1, fontSize: 15, lineHeight: 21, color: colors.success, fontFamily: fonts.semibold },
  link: { minHeight: 44, alignItems: 'center', justifyContent: 'center' },
  linkText: { fontSize: 15, color: colors.primary, fontWeight: '600' },
  error: { color: colors.danger, fontSize: 14 },
});
