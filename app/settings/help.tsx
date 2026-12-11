import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import React from 'react';
import { Linking, ScrollView, Text, View } from 'react-native';
import { SettingsGroup, SettingsRow } from '@/components/SettingsList';
import { styles } from '@/components/ui';
import { COMPANY, TO_BE_ADDED } from '@/constants/company';
import type { LegalPage } from '@/constants/legal';
import { colors, space } from '@/constants/theme';
import { SUPPORT_EMAIL, SUPPORT_WHATSAPP } from '@/services/settings';
import { useT } from '@/state/language';

/** Help & support: how to reach us, the common questions, every policy page, and who runs Kadhaipoma. */
export default function HelpScreen() {
  const t = useT();
  const router = useRouter();
  const soon = t('Coming soon');
  const email = SUPPORT_EMAIL || COMPANY.supportEmail;
  const phone = COMPANY.supportPhone;
  const legal = (page: LegalPage) => router.push({ pathname: '/settings/legal', params: { page } });

  return (
    <ScrollView contentContainerStyle={{ padding: space(4), paddingBottom: space(12), gap: space(5) }}>
      <Text style={styles.body}>
        {t('Questions, or something not working? Write to us and the Kadhaipoma team will reply.')}
      </Text>
      <SettingsGroup title={t('Contact us')}>
        <SettingsRow
          icon="logo-whatsapp"
          label="WhatsApp"
          detail={SUPPORT_WHATSAPP || soon}
          disabled={!SUPPORT_WHATSAPP}
          onPress={
            SUPPORT_WHATSAPP ? () => Linking.openURL(`https://wa.me/${SUPPORT_WHATSAPP.replace(/\D/g, '')}`) : undefined
          }
        />
        <SettingsRow
          icon="call-outline"
          label={t('Phone')}
          detail={phone || soon}
          disabled={!phone}
          onPress={phone ? () => Linking.openURL(`tel:${phone.replace(/\s/g, '')}`) : undefined}
        />
        <SettingsRow
          icon="mail-outline"
          label={t('Email')}
          detail={email || soon}
          disabled={!email}
          onPress={email ? () => Linking.openURL(`mailto:${email}`) : undefined}
          last
        />
      </SettingsGroup>
      <Text style={[styles.muted, { fontSize: 13, marginTop: -space(3) }]}>
        <Ionicons name="time-outline" size={13} color={colors.muted} /> {t(COMPANY.supportHours)}.{' '}
        {t('We usually reply within a day.')}
      </Text>

      <SettingsGroup title={t('Common questions')}>
        {FAQ.map((f, i) => (
          <View
            key={f.q}
            style={{
              padding: space(3.5),
              gap: space(1),
              borderBottomWidth: i < FAQ.length - 1 ? 1 : 0,
              borderBottomColor: colors.border,
            }}
          >
            <Text style={[styles.body, { fontWeight: '700' }]}>{t(f.q)}</Text>
            <Text style={styles.muted}>{t(f.a)}</Text>
          </View>
        ))}
      </SettingsGroup>

      <SettingsGroup title={t('Safety and policies')}>
        <SettingsRow icon="shield-half-outline" label={t('Safety centre')} onPress={() => router.push('/safety')} />
        <SettingsRow icon="lock-closed-outline" label={t('Privacy policy')} onPress={() => legal('privacy')} />
        <SettingsRow icon="document-text-outline" label={t('Terms & conditions')} onPress={() => legal('terms')} />
        <SettingsRow icon="receipt-outline" label={t('Payments & refunds')} onPress={() => legal('refunds')} />
        <SettingsRow icon="megaphone-outline" label={t('Grievance & escalation')} onPress={() => legal('grievance')} />
        <SettingsRow icon="happy-outline" label={t('Child safety policy')} onPress={() => legal('child-safety')} last />
      </SettingsGroup>

      <View style={{ gap: space(1) }}>
        <Text style={styles.caption}>{t('Kadhaipoma is run by')}</Text>
        <Text style={[styles.body, { fontWeight: '700' }]}>{COMPANY.legalName}</Text>
        {COMPANY.cin ? <Text style={styles.muted}>CIN {COMPANY.cin}</Text> : null}
        <Text style={styles.muted}>{COMPANY.registeredOffice || `${t('Registered office')}: ${t(TO_BE_ADDED)}`}</Text>
      </View>
    </ScrollView>
  );
}

const FAQ: { q: string; a: string }[] = [
  {
    q: 'Is Kadhaipoma free?',
    a: 'Yes. Joining, matches, invites and conversations after an invite is accepted are free. Only porutham reports are paid.',
  },
  {
    q: 'Who can see my photos?',
    a: 'You choose: everyone, or only families whose invite you accept. Screenshots are blocked in the Kadhaipoma phone app.',
  },
  {
    q: 'When can a family call us?',
    a: 'Parents’ numbers show in full only after both families accept an invite. Until then only the last two digits show.',
  },
  {
    q: 'Can my parents help run my profile?',
    a: 'Yes. Use ☰ → Invite family or a well-wisher. Family can browse, shortlist and suggest; well-wishers can only suggest.',
  },
  {
    q: 'Will a family know if I say “Not now”?',
    a: 'No. They are never told. The invite simply stays unanswered for them.',
  },
  {
    q: 'How do I delete my account?',
    a: 'Settings → Delete account. Your profile disappears at once, and your data is deleted within 90 days.',
  },
];
