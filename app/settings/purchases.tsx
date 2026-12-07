import { Ionicons } from '@expo/vector-icons';
import React, { useEffect, useState } from 'react';
import { Alert, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { EmptyState, formatDate, styles } from '@/components/ui';
import { colors, radius, space } from '@/constants/theme';
import { REPORT_PRODUCTS, openReport } from '@/services/horoscope';
import { profileName } from '@/services/matches';
import { usesAstrology } from '@/services/permissions';
import { listSavedReports } from '@/services/reports';
import { useT } from '@/state/language';
import { useSession } from '@/state/session';
import type { SavedReport } from '@/types/domain';

/**
 * Everything bought for this profile. Today that's the two horoscope reports, so with horoscope matching off the
 * list is empty (the reports are kept and come back when it's switched on). Payments are a test stub
 * (services/payments.ts), so there's no amount yet: Phase 5 keeps the gateway's amount with each purchase.
 */
export default function PurchasesScreen() {
  const t = useT();
  const { activeProfile: p } = useSession();
  const [reports, setReports] = useState<SavedReport[] | null>(null);
  const [names, setNames] = useState<Record<string, string>>({});

  useEffect(() => {
    if (!p) return;
    listSavedReports(p.id).then(async (list) => {
      setReports(list);
      const ids = [...new Set(list.map((r) => r.matchId).filter((x): x is string => !!x))];
      const pairs = await Promise.all(ids.map(async (id) => [id, await profileName(id)] as const));
      setNames(Object.fromEntries(pairs));
    });
  }, [p]);

  if (!p || reports == null) return null;
  const shown = usesAstrology(p) ? reports : [];

  return (
    <ScrollView contentContainerStyle={{ padding: space(4), gap: space(3) }}>
      {shown.length === 0 ? (
        <EmptyState
          icon="receipt-outline"
          title={t('Nothing bought yet')}
          text={t('Reports you buy show here, ready to open again.')}
        />
      ) : (
        shown.map((r) => (
          <View key={r.id} style={s.row}>
            <Ionicons name="document-text-outline" size={22} color={colors.primary} />
            <View style={{ flex: 1, gap: 2 }}>
              <Text style={[styles.body, { fontWeight: '700' }]}>{t(REPORT_PRODUCTS[r.product].title)}</Text>
              {r.matchId && names[r.matchId] ? <Text style={styles.muted}>{names[r.matchId]}</Text> : null}
              <Text style={[styles.muted, { fontSize: 13 }]}>
                {formatDate(r.createdAt.slice(0, 10))} · {r.language === 'ta' ? 'தமிழ்' : 'English'} ·{' '}
                {t('Test payment')}
              </Text>
            </View>
            <Pressable
              onPress={() => openReport(r.pdfPath).catch((e: unknown) => Alert.alert(e instanceof Error ? e.message : String(e)))}
              accessibilityRole="link"
              accessibilityLabel={`${t('View')}: ${t(REPORT_PRODUCTS[r.product].title)}`}
              style={({ pressed }) => [s.view, pressed && { opacity: 0.7 }]}
            >
              <Text style={s.viewText}>{t('View')}</Text>
            </Pressable>
          </View>
        ))
      )}
    </ScrollView>
  );
}

const s = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space(3),
    padding: space(4),
    backgroundColor: colors.surface,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
  },
  view: {
    minHeight: 44,
    minWidth: 64,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: space(3),
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.primary,
  },
  viewText: { color: colors.primary, fontWeight: '700' },
});
