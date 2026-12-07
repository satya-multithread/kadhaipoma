import { FormScroll } from '@/components/FormScroll';
import { useRouter } from 'expo-router';
import React, { useState } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { Button, Card, styles as ui } from '@/components/ui';
import { colors, radius, space } from '@/constants/theme';
import { requestOtp } from '@/services/auth';
import { USE_MOCKS } from '@/services/config';
import { DEMO_ACCOUNTS } from '@/services/mocks/db';
import { useSession } from '@/state/session';
import type { SignInMethod } from '@/types/domain';
import { emailSchema, phoneSchema } from '@/types/schemas';
import { useT } from '@/state/language';

export default function SignIn() {
  const router = useRouter();
  const { setPendingSignIn } = useSession();
  const t = useT();
  // Pre-alpha signs in by email; phone OTP waits for the SMS provider (founder, 2026-12-07).
  const [method, setMethod] = useState<SignInMethod>(USE_MOCKS ? 'phone' : 'email');
  const [value, setValue] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function send(m: SignInMethod = method, v: string = value) {
    const parsed = (m === 'phone' ? phoneSchema : emailSchema).safeParse(m === 'phone' ? v.replace(/\D/g, '') : v);
    if (!parsed.success) return setError(t(parsed.error.issues[0]?.message ?? 'Check what you entered'));
    setError(null);
    setLoading(true);
    try {
      await requestOtp(m, parsed.data);
      setPendingSignIn({ method: m, value: parsed.data });
      router.push('/verify');
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setLoading(false);
    }
  }

  return (
    <FormScroll contentContainerStyle={{ padding: space(5), gap: space(5) }}>
      <View>
        <Text style={ui.h2}>{t('Sign in or create an account')}</Text>
        <Text style={[ui.muted, { marginTop: space(1) }]}>
          {t('We’ll send you a 6-digit code. No passwords to remember.')}
        </Text>
      </View>

      <View style={s.segment}>
        {(['phone', 'email'] as const).map((m) => (
          <Pressable
            key={m}
            accessibilityRole="button"
            accessibilityState={{ selected: method === m }}
            onPress={() => {
              setMethod(m);
              setValue('');
              setError(null);
            }}
            style={[s.segmentItem, method === m && s.segmentActive]}
          >
            <Text style={[s.segmentText, method === m && { color: '#fff' }]}>
              {t(m === 'phone' ? 'Mobile number' : 'Email')}
            </Text>
          </Pressable>
        ))}
      </View>

      <View>
        <Text style={ui.label}>{t(method === 'phone' ? 'Mobile number' : 'Email address')}</Text>
        <View style={{ flexDirection: 'row', gap: space(2) }}>
          {method === 'phone' && (
            <View style={[ui.input, { justifyContent: 'center' }]}>
              <Text style={{ fontSize: 16, color: colors.text }}>+91</Text>
            </View>
          )}
          <TextInput
            value={value}
            onChangeText={setValue}
            placeholder={method === 'phone' ? '98765 43210' : 'you@example.com'}
            placeholderTextColor={colors.muted}
            keyboardType={method === 'phone' ? 'phone-pad' : 'email-address'}
            autoCapitalize="none"
            autoComplete={method === 'phone' ? 'tel' : 'email'}
            maxLength={method === 'phone' ? 12 : 120}
            style={[ui.input, { flex: 1 }]}
            onSubmitEditing={() => send()}
            returnKeyType="send"
          />
        </View>
        {error ? <Text style={s.error}>{error}</Text> : null}
      </View>

      <Button title={t('Send code')} onPress={() => send()} loading={loading} disabled={!value.trim()} />

      {USE_MOCKS && (
        <Card style={{ gap: space(2) }}>
          <Text style={[ui.body, { fontWeight: '700' }]}>Demo accounts</Text>
          <Text style={ui.muted}>
            Test data only. Any new number or email starts a fresh sign-up. The code is always 123456.
          </Text>
          {DEMO_ACCOUNTS.map((d) => (
            <Pressable key={d.email} onPress={() => send('email', d.email)} accessibilityRole="button" style={s.demo}>
              <Text style={{ color: colors.primary, fontWeight: '600' }}>{d.label}</Text>
              <Text style={[ui.muted, { fontSize: 13 }]}>{d.email}</Text>
            </Pressable>
          ))}
        </Card>
      )}
    </FormScroll>
  );
}

const s = StyleSheet.create({
  segment: {
    flexDirection: 'row',
    backgroundColor: colors.surface,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 4,
  },
  segmentItem: {
    flex: 1,
    paddingVertical: space(2.5),
    alignItems: 'center',
    borderRadius: radius.sm,
  },
  segmentActive: { backgroundColor: colors.primary },
  segmentText: { fontWeight: '600', color: colors.text },
  error: { color: colors.primary, marginTop: space(2), fontSize: 13 },
  demo: {
    paddingVertical: space(2),
    borderTopWidth: 1,
    borderTopColor: colors.border,
  },
});
