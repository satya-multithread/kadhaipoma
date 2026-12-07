import { Ionicons } from '@expo/vector-icons';
import React, { useEffect, useState } from 'react';
import { Platform, Pressable, StyleSheet, Text, TextStyle, View } from 'react-native';
import { colors, radius, space } from '@/constants/theme';
import { useT } from '@/state/language';

/**
 * The verified tick (founder, 2026-12-07): a small filled tick after the bride/groom's name, nothing else. No
 * label, no box, and nothing at all when a profile isn't verified. Tapping it says "Identity verified" for a moment.
 * Verification belongs to the bride/groom's profile only (`Profile.verifiedAt`, set by the server flow).
 */
export function VerifiedBadge({ size = 16, inline }: { size?: number; inline?: boolean }) {
  const t = useT();
  const [open, setOpen] = useState(false);

  useEffect(() => {
    if (!open) return;
    const id = setTimeout(() => setOpen(false), 2000);
    return () => clearTimeout(id);
  }, [open]);

  // Inside a sentence or a wrapping name (light backgrounds only): plain text glyphs, so it flows with the words.
  if (inline) {
    return (
      <Text>
        <Text
          onPress={() => setOpen((o) => !o)}
          // On web a "button" here becomes an inline-block, which lets the tick wrap away from the name.
          accessibilityRole={Platform.OS === 'web' ? undefined : 'button'}
          accessibilityLabel={t('Verified profile')}
          suppressHighlighting
        >
          <Ionicons name="checkmark-circle" size={size} color={colors.verified} />
        </Text>
        {open ? <Text style={s.tipInline}>{` ${t('Identity verified')}`}</Text> : null}
      </Text>
    );
  }

  return (
    <View style={s.wrap}>
      <Pressable
        onPress={() => setOpen((o) => !o)}
        // On web a "button" role renders <button>, and the tick often sits inside a card that is a button already.
        accessibilityRole={Platform.OS === 'web' ? undefined : 'button'}
        accessibilityLabel={t('Verified profile')}
        hitSlop={14}
        style={[s.dot, { width: size, height: size, borderRadius: size / 2 }]}
      >
        <Ionicons name="checkmark-circle" size={size + 2} color={colors.verified} style={{ margin: -1 }} />
      </Pressable>
      {open && (
        <View style={s.tip} accessibilityLiveRegion="polite">
          <Text style={s.tipText}>{t('Identity verified')}</Text>
        </View>
      )}
    </View>
  );
}

interface NameWithBadgeProps {
  verified?: boolean;
  style?: TextStyle | (TextStyle | false | undefined)[];
  numberOfLines?: number;
  badgeSize?: number;
  children: React.ReactNode;
}

/**
 * A name with the tick right after it, when verified. One-line names (cards) shrink first so the tick never gets
 * cut off; names that may wrap carry the tick inline after the last word.
 */
export function NameWithBadge({ verified, style, numberOfLines, badgeSize = 16, children }: NameWithBadgeProps) {
  if (!verified) {
    return (
      <Text style={style} numberOfLines={numberOfLines}>
        {children}
      </Text>
    );
  }
  // A name that may wrap: the tick sits inline after the last word, so it never floats beside the whole block.
  if (numberOfLines == null) {
    return (
      <Text style={style}>
        {children}
        {'\u00A0'}
        <VerifiedBadge size={badgeSize} inline />
      </Text>
    );
  }
  return (
    <View style={s.row}>
      <Text style={[{ flexShrink: 1 }, ...(Array.isArray(style) ? style : [style])]} numberOfLines={numberOfLines}>
        {children}
      </Text>
      <VerifiedBadge size={badgeSize} />
    </View>
  );
}

const s = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: space(1) },
  wrap: { flexDirection: 'row', alignItems: 'center', gap: space(1.5) },
  // A white disc behind the tick, so it reads on photos and dark gradients as well as on ivory.
  dot: { backgroundColor: '#fff', alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
  tip: {
    paddingHorizontal: space(2),
    paddingVertical: 2,
    borderRadius: radius.pill,
    backgroundColor: colors.text,
  },
  tipText: { color: '#fff', fontSize: 12, fontWeight: '600' },
  tipInline: {
    color: colors.verified,
    fontSize: 13,
    fontWeight: '600',
    // Not the display font of the name it sits next to.
    fontFamily: Platform.select({
      ios: 'System',
      android: 'sans-serif',
      default: 'system-ui, -apple-system, sans-serif',
    }),
  },
});
