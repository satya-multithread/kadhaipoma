import { Ionicons } from '@expo/vector-icons';
import React, { useState } from 'react';
import { Linking, Modal, Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { colors, fonts, radius, space } from '@/constants/theme';
import { REPORT_PRODUCTS, reportLink, type ReportResult } from '@/services/horoscope';
import { payForReport, type PaymentReceipt } from '@/services/payments';
import { useLanguage } from '@/state/language';
import type { PaidReport, ReportLanguage } from '@/types/domain';
import { ChoiceChips } from './ChoiceChips';
import { Button, styles } from './ui';

interface ReportPurchaseSheetProps {
  product: PaidReport;
  visible: boolean;
  onClose: () => void;
  /** Makes the report once payment is done. */
  makeReport: (language: ReportLanguage, receipt: PaymentReceipt) => Promise<ReportResult>;
  /** For whom, e.g. "Meena & Arun". */
  forWhom?: string;
  /** Called once the report is made and saved. */
  onMade?: () => void;
}

const LANGUAGES = [
  { value: 'ta', label: 'தமிழ்' },
  { value: 'en', label: 'English' },
];

/**
 * Buying a paid PDF report: pick the report's language, pay, then open the PDF.
 * Payment is a test stub for now (services/payments.ts): it says so plainly and takes no money.
 */
export function ReportPurchaseSheet({ product, visible, onClose, makeReport, forWhom, onMade }: ReportPurchaseSheetProps) {
  const { t, horoscopeLang } = useLanguage();
  const insets = useSafeAreaInsets();
  // Reports start in the horoscope language (Tamil by default); they can still pick English here.
  const [language, setLanguage] = useState<ReportLanguage>(horoscopeLang);
  const [busy, setBusy] = useState<'paying' | 'making' | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pdf, setPdf] = useState<string | null>(null);
  const info = REPORT_PRODUCTS[product];

  function close() {
    setError(null);
    setPdf(null);
    setBusy(null);
    onClose();
  }

  async function payAndMake() {
    setError(null);
    try {
      setBusy('paying');
      const receipt = await payForReport(product);
      setBusy('making');
      const r = await makeReport(language, receipt);
      const url = await reportLink(r.pdfPath);
      setPdf(url);
      onMade?.();
      await Linking.openURL(url);
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(null);
    }
  }

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={close}>
      <Pressable style={s.backdrop} onPress={close} accessibilityLabel={t('Close')} />
      <View style={[s.sheet, { paddingBottom: space(5) + insets.bottom }]}>
        <View style={s.bar}>
          <Text style={s.title}>{t(info.title)}</Text>
          <Pressable onPress={close} accessibilityRole="button" accessibilityLabel={t('Close')} hitSlop={12}>
            <Ionicons name="close" size={24} color={colors.muted} />
          </Pressable>
        </View>
        {forWhom ? <Text style={[styles.body, { fontWeight: '700' }]}>{forWhom}</Text> : null}
        <Text style={[styles.muted, { marginTop: space(1), marginBottom: space(4) }]}>{t(info.blurb)}</Text>

        {pdf ? (
          <View style={{ gap: space(3) }}>
            <View style={s.done}>
              <Ionicons name="checkmark-circle" size={22} color={colors.success} />
              <Text style={[styles.body, { flex: 1 }]}>{t('Your report is ready.')}</Text>
            </View>
            <Button title={t('Open the report')} icon="document-text-outline" onPress={() => Linking.openURL(pdf)} />
          </View>
        ) : (
          <>
            <ChoiceChips
              label={t('Report language')}
              options={LANGUAGES}
              selected={[language]}
              onToggle={(v) => setLanguage(v === 'en' ? 'en' : 'ta')}
            />
            <View style={s.test}>
              <Ionicons name="flask-outline" size={18} color={colors.accentInk} />
              <Text style={[styles.muted, { flex: 1, fontSize: 13 }]}>
                {t('Test mode: payment isn’t connected yet, so no money is taken.')}
              </Text>
            </View>
            {error ? <Text style={s.error}>{error}</Text> : null}
            <Button
              title={busy === 'making' ? t('Making the report…') : t('Pay and get the report (test)')}
              icon="card-outline"
              loading={busy != null}
              onPress={payAndMake}
            />
          </>
        )}
      </View>
    </Modal>
  );
}

const s = StyleSheet.create({
  backdrop: { flex: 1, backgroundColor: 'rgba(20,10,12,0.45)' },
  sheet: {
    backgroundColor: colors.surface,
    borderTopLeftRadius: radius.lg,
    borderTopRightRadius: radius.lg,
    paddingHorizontal: space(5),
    paddingTop: space(4),
  },
  bar: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: space(2) },
  title: { fontFamily: fonts.displayBold, fontSize: 18, color: colors.text, flex: 1 },
  test: {
    flexDirection: 'row',
    gap: space(2),
    alignItems: 'center',
    backgroundColor: colors.accentSoft,
    borderRadius: radius.sm,
    padding: space(3),
    marginBottom: space(4),
  },
  done: {
    flexDirection: 'row',
    gap: space(2),
    alignItems: 'center',
    backgroundColor: colors.successSoft,
    borderRadius: radius.sm,
    padding: space(3),
  },
  error: { color: colors.danger, marginBottom: space(3) },
});
