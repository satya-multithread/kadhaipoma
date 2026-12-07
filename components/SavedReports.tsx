import { Ionicons } from '@expo/vector-icons';
import React from 'react';
import { Alert, Pressable, StyleSheet, Text, View } from 'react-native';
import { colors, space } from '@/constants/theme';
import { REPORT_PRODUCTS, openReport } from '@/services/horoscope';
import { useT } from '@/state/language';
import type { SavedReport } from '@/types/domain';
import { formatDate, styles } from './ui';

/** Paid reports kept with the profile: tap one to open the PDF again. */
export function SavedReports({ reports }: { reports: SavedReport[] }) {
  const t = useT();
  if (reports.length === 0) return null;
  return (
    <View style={{ gap: space(1) }}>
      {reports.map((r) => (
        <Pressable
          key={r.id}
          onPress={() => openReport(r.pdfPath).catch((e: unknown) => Alert.alert(e instanceof Error ? e.message : String(e)))}
          accessibilityRole="link"
          style={({ pressed }) => [s.row, pressed && { opacity: 0.7 }]}
        >
          <Ionicons name="document-text-outline" size={20} color={colors.primary} />
          <View style={{ flex: 1 }}>
            <Text style={[styles.body, { fontWeight: '700' }]}>{t(REPORT_PRODUCTS[r.product].title)}</Text>
            <Text style={[styles.muted, { fontSize: 13 }]}>
              {r.language === 'ta' ? 'தமிழ்' : 'English'} · {formatDate(r.createdAt.slice(0, 10))}
            </Text>
          </View>
          <Ionicons name="open-outline" size={18} color={colors.faint} />
        </Pressable>
      ))}
    </View>
  );
}

const s = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: space(3), minHeight: 48, paddingVertical: space(1) },
});
