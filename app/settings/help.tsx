import { Ionicons } from '@expo/vector-icons';
import React from 'react';
import { Linking, ScrollView, Text } from 'react-native';
import { SettingsGroup, SettingsRow } from '@/components/SettingsList';
import { styles } from '@/components/ui';
import { colors, space } from '@/constants/theme';
import { SUPPORT_EMAIL, SUPPORT_WHATSAPP } from '@/services/settings';
import { useT } from '@/state/language';

/** Help & support. The contacts are set in services/settings.ts (TODO for the founder: still empty). */
export default function HelpScreen() {
  const t = useT();
  const soon = t('Coming soon');
  return (
    <ScrollView contentContainerStyle={{ padding: space(4), gap: space(5) }}>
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
          icon="mail-outline"
          label={t('Email')}
          detail={SUPPORT_EMAIL || soon}
          disabled={!SUPPORT_EMAIL}
          onPress={SUPPORT_EMAIL ? () => Linking.openURL(`mailto:${SUPPORT_EMAIL}`) : undefined}
          last
        />
      </SettingsGroup>
      <Text style={[styles.muted, { fontSize: 13 }]}>
        <Ionicons name="time-outline" size={13} color={colors.muted} /> {t('We usually reply within a day.')}
      </Text>
    </ScrollView>
  );
}
