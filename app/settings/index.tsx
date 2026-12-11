import { useRouter } from 'expo-router';
import React, { useEffect, useState } from 'react';
import { Alert, Modal, Pressable, ScrollView, Text, View } from 'react-native';
import { LanguageToggle } from '@/components/LanguageToggle';
import { SettingsGroup, SettingsRow } from '@/components/SettingsList';
import { VerifiedBadge } from '@/components/VerifiedBadge';
import { Button, Card, styles } from '@/components/ui';
import { colors, space } from '@/constants/theme';
import {
  canAddChildProfile,
  canChangeSettings,
  canDeleteAccount,
  isWellWisher,
  usesAstrology,
} from '@/services/permissions';
import {
  deleteAccount,
  getFamilyLinks,
  getHoroscope,
  isCasteNoBar,
  myFamilyLinks,
  setCasteNoBar,
  setUsesAstrology,
} from '@/services/profiles';
import { USE_MOCKS } from '@/services/config';
import { getNotifyInvites, setNotifyInvites } from '@/services/settings';
import { runQuarterlyCheck, setPaused, undoMarried } from '@/services/statusCheck';
import { useT } from '@/state/language';
import { useSession } from '@/state/session';
import { useShortlist } from '@/state/shortlist';
import type { FamilyLink } from '@/types/domain';

/**
 * Settings: four short groups, nothing more (founder, 2026-12-07: "keep it very simple").
 *   Matching: horoscope matching, caste no bar (saved on the profile; the feed applies them both ways), who sees
 *             photos, hidden profiles ("Don't show"), pause my profile, or "Marked as married · Undo" after the quarterly check (services/statusCheck.ts)
 *   Account: verified (or "Get verified · Coming soon"), language, notifications
 *   Payments: my purchases, payment methods
 *   Help: help & support, privacy, terms, sign out, delete account
 * Friends and well-wishers see only language, notifications, help and sign out.
 */
export default function SettingsScreen() {
  const router = useRouter();
  const t = useT();
  const { session, account, activeProfile: p, refresh, signOut } = useSession();
  const { refresh: refreshBell, hidden } = useShortlist();
  const [devNote, setDevNote] = useState<string | null>(null);
  const [links, setLinks] = useState<FamilyLink[] | null>(null);
  const [notify, setNotify] = useState(true);
  const [busy, setBusy] = useState<string | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [myLinks, setMyLinks] = useState<FamilyLink[]>([]);

  useEffect(() => {
    if (!p) return;
    getFamilyLinks(p.id).then(setLinks);
  }, [p]);
  useEffect(() => {
    if (session) getNotifyInvites(session.userId).then(setNotify);
    if (session) myFamilyLinks(session.userId).then(setMyLinks);
  }, [session]);

  if (!session || !p || !links) return null;

  const access = { profile: p, links };
  const wellWisher = isWellWisher(session.userId, access);
  const canChange = canChangeSettings(session.userId, access);
  const canDelete = canDeleteAccount(session.userId, access);
  const canAddChild = canAddChildProfile(account, myLinks);
  const astrology = usesAstrology(p);
  const noBar = isCasteNoBar(p);

  async function run(key: string, job: () => Promise<void>) {
    setBusy(key);
    try {
      await job();
    } catch (e) {
      const msg = e instanceof Error ? t(e.message) : String(e);
      Alert.alert(t('Couldn’t do that'), msg);
    } finally {
      setBusy(null);
    }
  }

  const toggleAstrology = (on: boolean) =>
    run('astro', async () => {
      if (!session || !p) return;
      await setUsesAstrology(session.userId, p.id, on);
      await refresh();
      // Switched on with no birth details yet: take them to the birth-details form.
      if (on && !(await getHoroscope(p.id))) router.push('/birth-details');
    });

  const toggleCaste = (on: boolean) =>
    run('caste', async () => {
      if (!session || !p) return;
      await setCasteNoBar(session.userId, p.id, on);
      await refresh();
    });

  const togglePause = (on: boolean) =>
    run('pause', async () => {
      if (!session || !p) return;
      await setPaused(session.userId, p.id, on);
      await Promise.all([refresh(), refreshBell()]);
    });

  const undo = () =>
    run('married', async () => {
      if (!session || !p) return;
      await undoMarried(session.userId, p.id);
      await refresh();
    });

  // Dev only: run the quarterly "still looking?" job now (Phase 5: pg_cron / scheduled edge function).
  const runCheck = () =>
    run('check', async () => {
      const r = await runQuarterlyCheck();
      await Promise.all([refresh(), refreshBell()]);
      setDevNote(`Asked ${r.asked.length}, paused ${r.paused.length}`);
    });

  // "Don't show" is each person's own list; well-wishers (no Matching group) find it under Account.
  const hiddenRow = (
    <SettingsRow
      icon="eye-off-outline"
      label={t('Hidden profiles')}
      detail={
        hidden.size === 0
          ? t('None yet. “Don’t show” on a match card hides it.')
          : t(hidden.size === 1 ? '1 profile' : '{n} profiles', { n: hidden.size })
      }
      onPress={() => router.push('/settings/hidden')}
    />
  );

  return (
    <ScrollView contentContainerStyle={{ padding: space(4), gap: space(6), paddingBottom: space(10) }}>
      {canChange && (
        <SettingsGroup title={t('Matching')}>
          <SettingsRow
            icon="sparkles-outline"
            label={t('We follow astrology')}
            detail={t('Porutham scores, birth charts and horoscope reports')}
            value={astrology}
            onValueChange={toggleAstrology}
            disabled={busy === 'astro'}
          />
          <SettingsRow
            icon="people-outline"
            label={t('Caste no bar')}
            detail={p.community ? undefined : t('Add your caste in Edit details first')}
            value={noBar}
            onValueChange={toggleCaste}
            disabled={busy === 'caste' || !p.community}
          />
          <SettingsRow
            icon="images-outline"
            label={t('Who can see photos')}
            detail={t((p.photoVisibility ?? 'accepted') === 'everyone' ? 'Everyone' : 'After an invite is accepted')}
            onPress={() => router.push('/photos')}
          />
          {hiddenRow}
          {p.status === 'married' ? (
            <SettingsRow
              icon="heart-outline"
              label={t('Marked as married')}
              detail={t('Other families can’t see the profile.')}
              right={
                <Pressable
                  onPress={undo}
                  disabled={busy === 'married'}
                  accessibilityRole="button"
                  hitSlop={8}
                  style={{ minHeight: 44, justifyContent: 'center', paddingHorizontal: space(2) }}
                >
                  <Text style={{ color: colors.primary, fontWeight: '700', fontSize: 15 }}>{t('Undo')}</Text>
                </Pressable>
              }
              last
            />
          ) : (
            <SettingsRow
              icon="pause-circle-outline"
              label={t('Pause my profile')}
              detail={t('Other families won’t see it until you switch this off.')}
              value={p.status === 'paused'}
              onValueChange={togglePause}
              disabled={busy === 'pause'}
              last
            />
          )}
        </SettingsGroup>
      )}

      <SettingsGroup title={t('Account')}>
        {canChange && (
          // Identity verification is the bride/groom's own (PLAN.md); the server sets verifiedAt, never the app.
          <SettingsRow
            icon="shield-checkmark-outline"
            label={t(p.verifiedAt ? 'Verified' : 'Get verified')}
            right={
              p.verifiedAt ? (
                <VerifiedBadge size={18} />
              ) : (
                <Text style={{ color: colors.muted, fontSize: 14 }}>{t('Coming soon')}</Text>
              )
            }
          />
        )}
        {!canChange && hiddenRow}
        <SettingsRow icon="language-outline" label={t('Language')} right={<LanguageToggle />} />
        <SettingsRow
          icon="notifications-outline"
          label={t('Invites and replies')}
          value={notify}
          onValueChange={(on) => {
            setNotify(on);
            setNotifyInvites(session.userId, on);
          }}
          last={!canAddChild}
        />
        {canAddChild && (
          // A parent registering a second child (founder, 2026-12-07): quiet, only here. Once there are two
          // profiles, "Acting for ▾" appears in the tab headers.
          <SettingsRow
            icon="person-add-outline"
            label={t('Add another son or daughter')}
            onPress={() => router.push('/add-child')}
            last
          />
        )}
      </SettingsGroup>

      {!wellWisher && (
        <SettingsGroup title={t('Payments')}>
          <SettingsRow
            icon="receipt-outline"
            label={t('My purchases')}
            onPress={() => router.push('/settings/purchases')}
          />
          <SettingsRow
            icon="card-outline"
            label={t('Payment methods')}
            onPress={() => router.push('/settings/payments')}
            last
          />
        </SettingsGroup>
      )}

      <SettingsGroup title={t('Help')}>
        <SettingsRow
          icon="help-circle-outline"
          label={t('Help & support')}
          onPress={() => router.push('/settings/help')}
        />
        <SettingsRow
          icon="shield-checkmark-outline"
          label={t('Privacy policy')}
          onPress={() => router.push({ pathname: '/settings/legal', params: { page: 'privacy' } })}
        />
        <SettingsRow
          icon="document-text-outline"
          label={t('Terms & conditions')}
          onPress={() => router.push({ pathname: '/settings/legal', params: { page: 'terms' } })}
        />
        <SettingsRow icon="shield-half-outline" label={t('Safety centre')} onPress={() => router.push('/safety')} />
        <SettingsRow
          icon="megaphone-outline"
          label={t('Grievance & escalation')}
          onPress={() => router.push({ pathname: '/settings/legal', params: { page: 'grievance' } })}
        />
        <SettingsRow icon="log-out-outline" label={t('Sign out')} onPress={signOut} last={!canDelete} />
        {canDelete && (
          <SettingsRow
            icon="trash-outline"
            label={t('Delete account')}
            danger
            onPress={() => setConfirmDelete(true)}
            last
          />
        )}
      </SettingsGroup>

      {__DEV__ && USE_MOCKS && (
        <SettingsGroup title="Developer">
          <SettingsRow
            icon="refresh-outline"
            label="Run the quarterly check now"
            detail={devNote ?? 'Asks profiles that are due; pauses unanswered ones after 30 days'}
            onPress={runCheck}
            last
          />
        </SettingsGroup>
      )}

      <Modal visible={confirmDelete} transparent animationType="fade" onRequestClose={() => setConfirmDelete(false)}>
        <View style={{ flex: 1, justifyContent: 'center', padding: space(5) }}>
          <Pressable
            style={{
              position: 'absolute',
              top: 0,
              bottom: 0,
              left: 0,
              right: 0,
              backgroundColor: 'rgba(20,10,12,0.45)',
            }}
            onPress={() => setConfirmDelete(false)}
            accessibilityLabel={t('Cancel')}
          />
          <Card style={{ gap: space(3), borderColor: colors.danger }}>
            <Text style={styles.h2}>{t('Delete your account?')}</Text>
            <Text style={styles.body}>
              {t(
                'This removes your account and the profile you run, with its matches and conversations. It can’t be undone.',
              )}
            </Text>
            <View style={{ flexDirection: 'row', gap: space(3) }}>
              <Button
                title={t('Cancel')}
                variant="secondary"
                onPress={() => setConfirmDelete(false)}
                style={{ flex: 1 }}
              />
              <Button
                title={t('Delete')}
                loading={busy === 'delete'}
                onPress={() =>
                  run('delete', async () => {
                    await deleteAccount(session.userId);
                    await signOut();
                  })
                }
                style={{ flex: 1, backgroundColor: colors.danger }}
              />
            </View>
          </Card>
        </View>
      </Modal>
    </ScrollView>
  );
}
