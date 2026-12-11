import { Ionicons } from '@expo/vector-icons';
import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { FormScroll } from '@/components/FormScroll';
import { Button, styles } from '@/components/ui';
import { colors, fonts, radius, space } from '@/constants/theme';
import { useT } from '@/state/language';

/** One answer on the review. Without `onEdit` it shows no pencil (fixed once the profile exists). */
export interface ReviewRow {
  key: string;
  label: string;
  value: string;
  onEdit?: () => void;
}

interface SignUpReviewProps {
  rows: ReviewRow[];
  /** True when they said they follow astrology: the horoscope is generated next, and the tick box shows. */
  withHoroscope: boolean;
  skipAstrology: boolean;
  onSkipAstrology: (on: boolean) => void;
  onConfirm: () => void;
  loading: boolean;
  error: string | null;
}

/**
 * The one look back at sign-up (founder, 2026-12-11): every answer so far, after the birth details and before the
 * horoscope and chart are made, each with a pencil to change it. A quiet tick box lets a family that doesn't follow
 * astrology carry on without the horoscope.
 */
export function SignUpReview({
  rows,
  withHoroscope,
  skipAstrology,
  onSkipAstrology,
  onConfirm,
  loading,
  error,
}: SignUpReviewProps) {
  const t = useT();
  const generate = withHoroscope && !skipAstrology;

  return (
    <FormScroll
      contentContainerStyle={{ padding: space(5), gap: space(4) }}
      footer={
        <View style={{ gap: space(3) }}>
          {withHoroscope ? (
            <Pressable
              onPress={() => onSkipAstrology(!skipAstrology)}
              accessibilityRole="checkbox"
              accessibilityState={{ checked: skipAstrology }}
              style={s.check}
              hitSlop={6}
            >
              <View style={[s.box, skipAstrology && s.boxOn]}>
                {skipAstrology ? <Ionicons name="checkmark" size={14} color={colors.surface} /> : null}
              </View>
              <Text style={s.checkText}>{t('We don’t follow astrology — skip the horoscope')}</Text>
            </Pressable>
          ) : null}
          {error ? <Text style={s.error}>{t(error)}</Text> : null}
          <Button
            title={generate ? t('Generate my horoscope') : withHoroscope ? t('Continue without horoscope') : t('Continue')}
            icon={generate ? 'sparkles-outline' : undefined}
            onPress={onConfirm}
            loading={loading}
          />
        </View>
      }
    >
      <Text style={styles.h2} accessibilityRole="header">
        {t('Check the details')}
      </Text>
      <Text style={styles.muted}>
        {withHoroscope
          ? t('The horoscope is made from these. Tap the pencil to change anything first.')
          : t('Tap the pencil to change anything before you carry on.')}
      </Text>
      <View style={s.list}>
        {rows.map((r, i) => {
          const body = (
            <>
              <View style={{ flex: 1, gap: 2 }}>
                <Text style={s.q}>{r.label}</Text>
                <Text style={s.a}>{r.value}</Text>
              </View>
              {r.onEdit ? <Ionicons name="create-outline" size={18} color={colors.primary} /> : null}
            </>
          );
          return r.onEdit ? (
            <Pressable
              key={r.key}
              onPress={r.onEdit}
              disabled={loading}
              accessibilityRole="button"
              accessibilityLabel={`${r.label} ${r.value}. ${t('Tap to change')}`}
              style={({ pressed }) => [s.row, i > 0 && s.divider, pressed && { opacity: 0.7 }]}
            >
              {body}
            </Pressable>
          ) : (
            <View key={r.key} style={[s.row, i > 0 && s.divider]} accessible accessibilityLabel={`${r.label} ${r.value}`}>
              {body}
            </View>
          );
        })}
      </View>
    </FormScroll>
  );
}

const s = StyleSheet.create({
  list: {
    backgroundColor: colors.surface,
    borderRadius: radius.md,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border,
  },
  row: { flexDirection: 'row', alignItems: 'center', gap: space(3), paddingHorizontal: space(4), paddingVertical: space(3), minHeight: 56 },
  divider: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.border },
  q: { fontSize: 13, color: colors.muted },
  a: { fontFamily: fonts.medium, fontSize: 16, color: colors.text },
  check: { flexDirection: 'row', alignItems: 'center', gap: space(2.5), minHeight: 44 },
  box: {
    width: 20,
    height: 20,
    borderRadius: 4,
    borderWidth: 1.5,
    borderColor: colors.muted,
    alignItems: 'center',
    justifyContent: 'center',
  },
  boxOn: { backgroundColor: colors.primary, borderColor: colors.primary },
  checkText: { flex: 1, fontSize: 14, color: colors.muted },
  error: { color: colors.danger, fontSize: 14 },
});
