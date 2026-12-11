import { Redirect } from 'expo-router';
import React, { useState } from 'react';
import { Text, TextInput, View } from 'react-native';
import { FormScroll } from '@/components/FormScroll';
import { Button, styles as ui } from '@/components/ui';
import { colors, space } from '@/constants/theme';
import { requestOtp, verifyOtp } from '@/services/auth';
import { USE_MOCKS } from '@/services/config';
import { useSession } from '@/state/session';
import { otpSchema } from '@/types/schemas';
import { useT } from '@/state/language';

export default function Verify() {
  const { pendingSignIn, completeSignIn } = useSession();
  const t = useT();
  const [code, setCode] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  if (!pendingSignIn) return <Redirect href="/sign-in" />;
  const { method, value } = pendingSignIn;
  const shown = method === 'phone' ? `+91 ${value.slice(0, 5)} ${value.slice(5)}` : value;

  async function verify(c: string = code) {
    const parsed = otpSchema.safeParse(c);
    if (!parsed.success) return setError(t(parsed.error.issues[0]?.message ?? 'Enter the code'));
    setError(null);
    setLoading(true);
    try {
      const session = await verifyOtp(method, value, parsed.data);
      await completeSignIn(session); // the root gate takes it from here
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
      setLoading(false);
    }
  }

  async function resend() {
    setNotice(null);
    await requestOtp(method, value);
    setNotice(t('A new code is on its way.'));
  }

  return (
    <FormScroll contentContainerStyle={{ padding: space(5), gap: space(5) }}>
      <View>
        <Text style={ui.h2}>{t('Enter the 6-digit code')}</Text>
        <Text style={[ui.muted, { marginTop: space(1) }]}>{t('Sent to {to}', { to: shown })}</Text>
      </View>

      <TextInput
        value={code}
        onChangeText={(typed) => {
          const digits = typed.replace(/\D/g, '').slice(0, 6);
          setCode(digits);
          if (digits.length === 6) verify(digits);
        }}
        keyboardType="number-pad"
        autoComplete="one-time-code"
        textContentType="oneTimeCode"
        maxLength={6}
        placeholder="••••••"
        placeholderTextColor={colors.muted}
        style={[ui.input, { fontSize: 23, letterSpacing: 12, textAlign: 'center' }]}
        autoFocus
        accessibilityLabel={t('6-digit code')}
      />
      {error ? <Text style={{ color: colors.primary, fontSize: 13 }}>{error}</Text> : null}
      {notice ? <Text style={[ui.muted, { fontSize: 13 }]}>{notice}</Text> : null}
      {USE_MOCKS && <Text style={[ui.muted, { fontSize: 13 }]}>{t('Demo mode: the code is 123456.')}</Text>}

      <Button title={t('Verify')} onPress={() => verify()} loading={loading} disabled={code.length !== 6} />
      <Button title={t('Resend code')} variant="ghost" onPress={resend} />
    </FormScroll>
  );
}
