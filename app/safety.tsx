import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import React from 'react';
import { Linking, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Card, styles } from '@/components/ui';
import { HELPLINES, SAFETY_TIPS, WHY_SAFER } from '@/constants/legal';
import { colors, fonts, radius, space } from '@/constants/theme';
import { useT } from '@/state/language';

type IconName = React.ComponentProps<typeof Ionicons>['name'];

/**
 * Safety centre (founder, 2026-12-11: "highlight why we are safer"), opened from the shield beside the bell on
 * every tab and from the ☰ menu. First what Kadhaipoma does that other apps don't, then tips, then helplines.
 */
export default function SafetyScreen() {
  const t = useT();
  const router = useRouter();
  const call = (v: string) => Linking.openURL(/^\d+$/.test(v) ? `tel:${v}` : `https://${v}`).catch(() => {});
  return (
    <ScrollView contentContainerStyle={{ padding: space(4), paddingBottom: space(12), gap: space(4) }}>
      <View style={s.hero}>
        <View style={s.heroIcon}>
          <Ionicons name="shield-checkmark" size={26} color={colors.gold} />
        </View>
        <Text accessibilityRole="header" style={s.heroTitle}>
          {t('Why Kadhaipoma is safer')}
        </Text>
        <Text style={s.heroText}>
          {t('Built for families, with privacy that stays in your hands from the first look to the first meeting.')}
        </Text>
      </View>

      <View style={s.grid}>
        {WHY_SAFER.map((w) => (
          <View key={w.title} style={s.tile}>
            <View style={s.tileIcon}>
              <Ionicons name={w.icon as IconName} size={18} color={colors.primary} />
            </View>
            <Text style={s.tileTitle}>{t(w.title)}</Text>
            <Text style={s.tileText}>{t(w.text)}</Text>
          </View>
        ))}
      </View>

      <Text accessibilityRole="header" style={styles.h2}>
        {t('Stay safe')}
      </Text>
      <Card style={{ gap: space(3) }}>
        {SAFETY_TIPS.map((tip, i) => (
          <View key={tip.title} style={{ flexDirection: 'row', gap: space(3) }}>
            <View style={s.num}>
              <Text style={s.numText}>{i + 1}</Text>
            </View>
            <View style={{ flex: 1, gap: 2 }}>
              <Text style={[styles.body, { fontFamily: fonts.semibold }]}>{t(tip.title)}</Text>
              <Text style={styles.muted}>{t(tip.text)}</Text>
            </View>
          </View>
        ))}
      </Card>

      <Text accessibilityRole="header" style={styles.h2}>
        {t('Need help now?')}
      </Text>
      <Card style={{ gap: 0, paddingVertical: space(1) }}>
        {HELPLINES.map(([who, v], i) => (
          <Pressable
            key={who}
            onPress={() => call(v)}
            accessibilityRole="link"
            style={[s.line, i < HELPLINES.length - 1 && { borderBottomWidth: 1, borderBottomColor: colors.border }]}
          >
            <Text style={[styles.body, { flex: 1 }]}>{t(who)}</Text>
            <Text style={[styles.body, { color: colors.primary, fontFamily: fonts.semibold }]}>{v}</Text>
          </Pressable>
        ))}
      </Card>

      <View style={{ flexDirection: 'row', gap: space(3) }}>
        <LinkTile
          icon="help-buoy-outline"
          label={t('Contact us')}
          onPress={() => router.push('/settings/help')}
        />
        <LinkTile
          icon="megaphone-outline"
          label={t('Raise a complaint')}
          onPress={() => router.push({ pathname: '/settings/legal', params: { page: 'grievance' } })}
        />
      </View>
    </ScrollView>
  );
}

function LinkTile({ icon, label, onPress }: { icon: IconName; label: string; onPress: () => void }) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      style={({ pressed }) => [s.linkTile, pressed && { opacity: 0.8 }]}
    >
      <Ionicons name={icon} size={18} color={colors.primary} />
      <Text style={s.linkText}>{label}</Text>
    </Pressable>
  );
}

const s = StyleSheet.create({
  hero: { backgroundColor: colors.primary, borderRadius: radius.lg, padding: space(5), gap: space(2) },
  heroIcon: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: 'rgba(255,255,255,0.12)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  heroTitle: { fontFamily: fonts.display, fontSize: 20, lineHeight: 25, color: colors.ivory },
  heroText: { fontSize: 14, lineHeight: 20, color: colors.ivorySoft },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: space(3) },
  tile: {
    flexBasis: '47%',
    flexGrow: 1,
    gap: space(1.5),
    padding: space(3),
    borderRadius: radius.md,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
  },
  tileIcon: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: colors.primaryTint,
    alignItems: 'center',
    justifyContent: 'center',
  },
  tileTitle: { fontFamily: fonts.semibold, fontSize: 14, lineHeight: 19, color: colors.text },
  tileText: { fontSize: 12.5, lineHeight: 17, color: colors.muted },
  num: {
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: colors.primarySoft,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 1,
  },
  numText: { color: colors.primary, fontSize: 12, fontWeight: '800' },
  line: { flexDirection: 'row', alignItems: 'center', minHeight: 44, gap: space(3) },
  linkTile: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: space(2),
    minHeight: 46,
    borderRadius: radius.sm,
    borderWidth: 1,
    borderColor: colors.primary,
    backgroundColor: colors.surface,
  },
  linkText: { color: colors.primary, fontFamily: fonts.semibold, fontSize: 14 },
});
