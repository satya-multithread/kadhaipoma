import { Ionicons } from '@expo/vector-icons';
import React from 'react';
import { ScrollView, Text, View } from 'react-native';
import { Card, styles } from '@/components/ui';
import { colors, space } from '@/constants/theme';
import { useT } from '@/state/language';

/**
 * How payments work. No card form, nothing stored: the payment gateway's own checkout takes UPI or card when
 * something is bought (Phase 5, PLAN.md). Today payments are a test stub (services/payments.ts).
 */
export default function PaymentMethodsScreen() {
  const t = useT();
  return (
    <ScrollView contentContainerStyle={{ padding: space(4), gap: space(4) }}>
      <Card style={{ gap: space(3) }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: space(3) }}>
          <Ionicons name="lock-closed-outline" size={22} color={colors.primary} />
          <Text style={[styles.h2, { flex: 1 }]}>{t('UPI or card, at checkout')}</Text>
        </View>
        <Text style={styles.body}>
          {t('Payments are made securely by UPI or card at checkout. Nothing is stored on your phone.')}
        </Text>
      </Card>
      <Text style={[styles.muted, { fontSize: 13 }]}>
        {t('Test mode: payment isn’t connected yet, so no money is taken.')}
      </Text>
    </ScrollView>
  );
}
