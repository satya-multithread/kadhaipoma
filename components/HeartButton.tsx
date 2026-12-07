import { Ionicons } from '@expo/vector-icons';
import React, { useState } from 'react';
import { ActivityIndicator, Alert, Pressable, StyleSheet } from 'react-native';
import { colors } from '@/constants/theme';
import { useT } from '@/state/language';

interface HeartButtonProps {
  /** True when the profile is already in Favourites. */
  saved: boolean;
  /** Adds or removes the profile from Favourites (the shared shortlist underneath). */
  onToggle: () => Promise<void>;
  /** Whose profile, for the screen-reader label. */
  name: string;
  size?: number;
}

/**
 * One-tap Favourites, like a heart on a song: outline when not saved, filled wine when saved. It replaces the old
 * "Shortlist" button (founder, 2026-12-06); the data is still the profile's shared shortlist.
 */
export function HeartButton({ saved, onToggle, name, size = 48 }: HeartButtonProps) {
  const t = useT();
  const [busy, setBusy] = useState(false);

  async function press() {
    setBusy(true);
    try {
      await onToggle();
    } catch (e) {
      Alert.alert(t('Couldn’t do that'), e instanceof Error ? t(e.message) : String(e));
    } finally {
      setBusy(false);
    }
  }

  return (
    <Pressable
      onPress={press}
      disabled={busy}
      accessibilityRole="button"
      accessibilityState={{ selected: saved, busy }}
      accessibilityLabel={`${t(saved ? 'Remove from favourites' : 'Add to favourites')}: ${name}`}
      hitSlop={4}
      style={({ pressed }) => [
        s.btn,
        { width: size, height: size, borderRadius: size / 2 },
        saved && s.on,
        pressed && { opacity: 0.8, transform: [{ scale: 0.94 }] },
      ]}
    >
      {busy ? (
        <ActivityIndicator size="small" color={colors.primary} />
      ) : (
        <Ionicons name={saved ? 'heart' : 'heart-outline'} size={size * 0.5} color={colors.primary} />
      )}
    </Pressable>
  );
}

const s = StyleSheet.create({
  btn: {
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
  },
  on: { backgroundColor: colors.primarySoft, borderColor: colors.primarySoft },
});
