import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import React, { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { LanguageToggle } from '@/components/LanguageToggle';
import { Button, type IconName } from '@/components/ui';
import { colors, fonts, radius, space } from '@/constants/theme';
import { useT } from '@/state/language';

const STEPS: { icon: IconName; title: string; text: string }[] = [
  {
    icon: 'create-outline',
    title: 'Tell us about your son or daughter',
    text: 'Or about yourself. One quick question at a time, no long forms.',
  },
  {
    icon: 'people-outline',
    title: 'See matches',
    text: 'With porutham, if your family follows astrology.',
  },
  {
    icon: 'chatbubbles-outline',
    title: 'Say “Kadhaipoma?”',
    text: 'And talk family to family once they accept.',
  },
];

const TRUST: { icon: IconName; text: string }[] = [
  { icon: 'shield-checkmark-outline', text: 'Verified profiles' },
  { icon: 'lock-closed-outline', text: 'Photos private until you accept' },
  { icon: 'home-outline', text: 'Run by family or by yourself' },
];

/**
 * The first screen: calm and white (docs/DESIGN.md). The wordmark, one promise, how it works in three steps, the
 * wedding-invitation feature that only Kadhaipoma has, a small trust row and one button.
 */
export default function Welcome() {
  const router = useRouter();
  const t = useT();
  const [why, setWhy] = useState(false);
  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.surface }}>
      <ScrollView contentContainerStyle={s.page}>
        <View style={{ flexDirection: 'row', justifyContent: 'flex-end' }}>
          <LanguageToggle />
        </View>

        <View style={s.hero}>
          <Text style={s.wordmark} accessibilityRole="header">
            Kadhaipoma
          </Text>
          <Text style={s.tamil}>கதைப்போமா?</Text>
          <Text style={s.promise}>{t('Where two families begin a conversation.')}</Text>
        </View>

        {/* Who we serve for now (services/community.ts): said up front, kindly, before anyone signs up. */}
        <View style={s.scope}>
          <Text style={s.scopeText}>
            {t('For Hindu, Jain, Sikh and Buddhist families of every caste, including those who prefer caste no bar.')}
          </Text>
          <Pressable
            onPress={() => setWhy((w) => !w)}
            accessibilityRole="button"
            accessibilityState={{ expanded: why }}
            hitSlop={6}
            style={({ pressed }) => [s.scopeLink, pressed && { opacity: 0.7 }]}
          >
            <Text style={s.scopeLinkText}>{t('Why these communities for now?')}</Text>
            <Ionicons name={why ? 'chevron-up' : 'chevron-down'} size={16} color={colors.primary} />
          </Pressable>
          {why ? (
            <View style={{ gap: space(2) }}>
              <Text style={s.stepText}>
                {t(
                  'This is about focus, not about opposing anyone. We respect every faith, and every family’s choices, including marriages across religions. Other communities have their own customs around marriage, and we want to serve each one properly rather than all at once.',
                )}
              </Text>
              <Text style={s.stepText}>{t('We hope to welcome families of other communities in the coming years.')}</Text>
            </View>
          ) : null}
        </View>

        <View style={s.divider}>
          <View style={s.line} />
          <Text style={s.dividerText}>{t('How it works')}</Text>
          <View style={s.line} />
        </View>

        <View style={{ gap: space(5) }}>
          {STEPS.map((step, i) => (
            <View key={step.title} style={s.step}>
              <View style={s.stepIcon}>
                <Ionicons name={step.icon} size={22} color={colors.primary} />
              </View>
              <View style={{ flex: 1, gap: space(0.5) }}>
                <Text style={s.stepTitle}>
                  {i + 1}. {t(step.title)}
                </Text>
                <Text style={s.stepText}>{t(step.text)}</Text>
              </View>
            </View>
          ))}
        </View>

        {/* The product's differentiator: always on the first screen. */}
        <View style={s.only}>
          <Ionicons name="flower-outline" size={22} color={colors.accent} />
          <View style={{ flex: 1, gap: space(0.5) }}>
            <Text style={s.onlyOver}>{t('Only on Kadhaipoma')}</Text>
            <Text style={s.stepText}>
              {t('Scan a wedding invitation and meet families going to the same wedding.')}
            </Text>
          </View>
        </View>

        <View style={s.trust}>
          {TRUST.map((item) => (
            <View key={item.text} style={s.trustItem}>
              <Ionicons name={item.icon} size={18} color={colors.muted} />
              <Text style={s.trustText}>{t(item.text)}</Text>
            </View>
          ))}
        </View>
      </ScrollView>

      <View style={s.footer}>
        <Button title={t('Get started')} onPress={() => router.push('/sign-in')} />
        <Pressable
          onPress={() => router.push('/sign-in')}
          accessibilityRole="link"
          hitSlop={6}
          style={({ pressed }) => [s.signIn, pressed && { opacity: 0.7 }]}
        >
          <Text style={s.signInText}>
            {t('Already have an account?')} <Text style={s.signInLink}>{t('Sign in')}</Text>
          </Text>
        </Pressable>
      </View>
    </SafeAreaView>
  );
}

const s = StyleSheet.create({
  page: { padding: space(6), paddingTop: space(4), gap: space(7) },
  hero: { alignItems: 'center', gap: space(1) },
  wordmark: { fontFamily: fonts.brand, fontSize: 48, lineHeight: 56, color: colors.primary },
  tamil: { fontSize: 16, color: colors.accentInk },
  promise: { fontSize: 17, lineHeight: 25, color: colors.text, textAlign: 'center', marginTop: space(3) },
  scope: {
    gap: space(1),
    padding: space(4),
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: 'rgba(176,138,62,0.35)',
    backgroundColor: colors.accentSoft,
  },
  scopeText: { fontSize: 15, lineHeight: 22, color: colors.accentInk },
  scopeLink: { flexDirection: 'row', alignItems: 'center', gap: space(1), minHeight: 44 },
  scopeLinkText: { fontSize: 15, fontWeight: '600', color: colors.primary },
  divider: { flexDirection: 'row', alignItems: 'center', gap: space(3) },
  line: { flex: 1, height: 1, backgroundColor: colors.border },
  dividerText: { fontFamily: fonts.semibold, fontSize: 15, color: colors.text },
  step: { flexDirection: 'row', gap: space(4), alignItems: 'flex-start' },
  stepIcon: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: colors.primaryTint,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepTitle: { fontFamily: fonts.semibold, fontSize: 16, lineHeight: 22, color: colors.text },
  stepText: { fontSize: 15, lineHeight: 21, color: colors.muted },
  only: {
    flexDirection: 'row',
    gap: space(4),
    padding: space(4),
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.bg,
  },
  onlyOver: {
    fontSize: 12,
    fontWeight: '700',
    letterSpacing: 1,
    textTransform: 'uppercase',
    color: colors.accentInk,
  },
  trust: { gap: space(3) },
  trustItem: { flexDirection: 'row', alignItems: 'center', gap: space(3) },
  trustText: { flex: 1, fontSize: 14, lineHeight: 20, color: colors.muted },
  footer: {
    paddingHorizontal: space(6),
    paddingTop: space(3),
    paddingBottom: space(4),
    borderTopWidth: 1,
    borderTopColor: colors.border,
    backgroundColor: colors.surface,
  },
  signIn: { minHeight: 44, alignItems: 'center', justifyContent: 'center', marginTop: space(1) },
  signInText: { fontSize: 15, color: colors.muted },
  signInLink: { color: colors.primary, fontWeight: '700' },
});
