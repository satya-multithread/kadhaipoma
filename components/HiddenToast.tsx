import { Ionicons } from '@expo/vector-icons';
import React, { useEffect, useState } from 'react';
import { Alert, Pressable, StyleSheet, Text, View } from 'react-native';
import { colors, fonts, radius, space } from '@/constants/theme';
import { useT } from '@/state/language';
import { useShortlist } from '@/state/shortlist';

/** How long "Hidden · Undo" stays before it goes by itself. */
const SHOW_MS = 6000;

/**
 * The short note after "Don't show": "Hidden" with Undo, which shows the profile again. Screens with match cards
 * put it just above their bottom bar.
 */
export function HiddenToast() {
  const t = useT();
  const { lastHidden, unhide, dismissHidden } = useShortlist();
  const [busy, setBusy] = useState(false);

  // Counted from the moment of hiding, so coming back to the screen later doesn't bring an old note back.
  useEffect(() => {
    if (!lastHidden) return;
    const left = SHOW_MS - (Date.now() - lastHidden.at);
    if (left <= 0) return dismissHidden();
    const timer = setTimeout(dismissHidden, left);
    return () => clearTimeout(timer);
  }, [lastHidden, dismissHidden]);

  if (!lastHidden) return null;

  async function undo() {
    if (!lastHidden) return;
    setBusy(true);
    try {
      await unhide(lastHidden.id);
    } catch (e) {
      Alert.alert(t('Couldn’t do that'), e instanceof Error ? t(e.message) : String(e));
    } finally {
      setBusy(false);
    }
  }

  return (
    <View style={s.wrap} accessibilityLiveRegion="polite">
      <View style={s.toast}>
        <Ionicons name="eye-off-outline" size={18} color="#fff" />
        <Text style={s.text} numberOfLines={1} accessibilityLabel={t('{name} is hidden', { name: lastHidden.name })}>
          {t('Hidden')}
        </Text>
        <Pressable onPress={undo} disabled={busy} accessibilityRole="button" hitSlop={8} style={s.undo}>
          <Text style={s.undoText}>{t('Undo')}</Text>
        </Pressable>
      </View>
    </View>
  );
}

const s = StyleSheet.create({
  wrap: { paddingHorizontal: space(4), paddingBottom: space(2), backgroundColor: 'transparent' },
  toast: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space(2.5),
    paddingLeft: space(4),
    paddingRight: space(2),
    minHeight: 52,
    borderRadius: radius.sm,
    backgroundColor: colors.text,
  },
  text: { flex: 1, color: '#fff', fontSize: 14, lineHeight: 19 },
  undo: { minHeight: 44, minWidth: 64, alignItems: 'center', justifyContent: 'center', paddingHorizontal: space(2) },
  undoText: { color: '#F3C9D3', fontSize: 15, fontFamily: fonts.semibold },
});
