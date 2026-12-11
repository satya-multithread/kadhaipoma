import { Ionicons } from '@expo/vector-icons';
import React from 'react';
import {
  ActivityIndicator,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  TextInputProps,
  View,
  ViewStyle,
  useWindowDimensions,
} from 'react-native';
import { colors, fonts, radius, shadow, space } from '@/constants/theme';

export type IconName = React.ComponentProps<typeof Ionicons>['name'];

interface ButtonProps {
  title: string;
  onPress: () => void;
  variant?: 'primary' | 'secondary' | 'ghost' | 'gold';
  icon?: IconName;
  loading?: boolean;
  disabled?: boolean;
  style?: ViewStyle;
}

export function Button({ title, onPress, variant = 'primary', icon, loading, disabled, style }: ButtonProps) {
  const isPrimary = variant === 'primary';
  const fg = isPrimary ? '#fff' : variant === 'gold' ? colors.primaryDark : colors.primary;
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      disabled={disabled || loading}
      style={({ pressed }) => [
        styles.btn,
        isPrimary && styles.btnPrimary,
        variant === 'secondary' && styles.btnSecondary,
        variant === 'gold' && { backgroundColor: colors.gold },
        (disabled || loading) && { opacity: 0.45 },
        pressed && { opacity: 0.85, transform: [{ scale: 0.985 }] },
        style,
      ]}
    >
      {loading ? (
        <ActivityIndicator color={fg} />
      ) : (
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: space(2) }}>
          {icon && <Ionicons name={icon} size={18} color={fg} />}
          <Text style={[styles.btnText, { color: fg }]}>{title}</Text>
        </View>
      )}
    </Pressable>
  );
}

/** A light round icon button for headers (bell, settings): 44 across, white with a hairline. */
export function IconButton({
  icon,
  label,
  onPress,
}: {
  icon: IconName;
  label: string;
  onPress: () => void;
}) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={label}
      hitSlop={6}
      style={({ pressed }) => [styles.iconBtn, pressed && { opacity: 0.7 }]}
    >
      <Ionicons name={icon} size={22} color={colors.text} />
    </Pressable>
  );
}

export function Field({ label, hint, ...props }: TextInputProps & { label: string; hint?: string }) {
  return (
    <View style={{ marginBottom: space(4) }}>
      <Text style={styles.label}>{label}</Text>
      <TextInput placeholderTextColor={colors.faint} style={styles.input} {...props} />
      {hint ? <Text style={styles.hint}>{hint}</Text> : null}
    </View>
  );
}

export function Card({ children, style }: { children: React.ReactNode; style?: ViewStyle | ViewStyle[] }) {
  return <View style={[styles.card, style]}>{children}</View>;
}

type PillTone = 'muted' | 'gold' | 'green' | 'primary';
const PILL: Record<PillTone, { bg: string; fg: string }> = {
  muted: { bg: '#F3EFEC', fg: colors.muted },
  gold: { bg: colors.accentSoft, fg: colors.accentInk },
  green: { bg: colors.successSoft, fg: colors.success },
  primary: { bg: colors.primaryTint, fg: colors.primary },
};

export function Pill({ text, tone = 'muted', icon }: { text: string; tone?: PillTone; icon?: IconName }) {
  const t = PILL[tone];
  return (
    <View style={[styles.pill, { backgroundColor: t.bg }]}>
      {icon && <Ionicons name={icon} size={13} color={t.fg} />}
      <Text style={{ color: t.fg, fontSize: 12, fontFamily: fonts.medium }}>{text}</Text>
    </View>
  );
}

/** A tab screen's title in the white header: bold sans title, optional muted line under it. */
export function ScreenHeader({
  title,
  subtitle,
  right,
}: {
  title: string;
  subtitle?: string;
  right?: React.ReactNode;
}) {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'flex-end', gap: space(3) }}>
      <View style={{ flex: 1, gap: space(1) }}>
        <Text accessibilityRole="header" style={styles.display}>
          {title}
        </Text>
        {subtitle ? <Text style={[styles.muted, { fontSize: 14, lineHeight: 20 }]}>{subtitle}</Text> : null}
      </View>
      {right}
    </View>
  );
}

/**
 * A "label: value" line in a details card. With large text turned up on the phone (common for parents and
 * grandparents) the label goes above the value instead of squeezing both into one line.
 */
export function InfoRow({ label, value }: { label: string; value: string }) {
  const { fontScale } = useWindowDimensions();
  if (fontScale >= 1.3) {
    return (
      <View style={{ gap: space(0.5) }}>
        <Text style={styles.muted}>{label}</Text>
        <Text style={styles.body}>{value}</Text>
      </View>
    );
  }
  return (
    <View style={{ flexDirection: 'row', gap: space(3) }}>
      <Text style={[styles.muted, { width: 124 }]}>{label}</Text>
      <Text style={[styles.body, { flex: 1 }]}>{value}</Text>
    </View>
  );
}

/** A section heading with an optional count or action on the right. */
export function SectionHeader({ title, detail }: { title: string; detail?: string }) {
  return (
    <View
      style={{ flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between', marginTop: space(2) }}
    >
      <Text style={styles.h2}>{title}</Text>
      {detail ? <Text style={styles.caption}>{detail}</Text> : null}
    </View>
  );
}

/** Icon in a soft circle, one bold line, one sentence, optional action. */
export function EmptyState({
  icon,
  title,
  text,
  action,
}: {
  icon: IconName;
  title: string;
  text: string;
  action?: { title: string; onPress: () => void; icon?: IconName };
}) {
  return (
    <View style={{ alignItems: 'center', gap: space(3), paddingVertical: space(8), paddingHorizontal: space(4) }}>
      <View style={styles.emptyIcon}>
        <Ionicons name={icon} size={28} color={colors.primary} />
      </View>
      <Text style={[styles.title, { textAlign: 'center' }]}>{title}</Text>
      <Text style={[styles.muted, { textAlign: 'center' }]}>{text}</Text>
      {action && (
        <Button title={action.title} icon={action.icon} onPress={action.onPress} style={{ marginTop: space(2) }} />
      )}
    </View>
  );
}

export const styles = StyleSheet.create({
  btn: {
    minHeight: 46,
    paddingVertical: space(2.5),
    paddingHorizontal: space(5),
    borderRadius: radius.sm,
    alignItems: 'center',
    justifyContent: 'center',
  },
  iconBtn: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
  },
  btnPrimary: { backgroundColor: colors.primary },
  btnSecondary: { backgroundColor: colors.surface, borderWidth: 1.5, borderColor: colors.primary },
  btnText: { color: '#fff', fontSize: 14, fontFamily: fonts.semibold },
  label: { fontSize: 13, fontWeight: '600', color: colors.muted, marginBottom: space(1.5) },
  hint: { fontSize: 12.5, color: colors.muted, marginTop: space(1) },
  input: {
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.sm,
    paddingHorizontal: space(3.5),
    paddingVertical: space(2.5),
    fontSize: 14,
    color: colors.text,
  },
  card: {
    backgroundColor: colors.surface,
    borderRadius: radius.md,
    padding: space(3.5),
    borderWidth: 1,
    borderColor: colors.border,
    ...shadow.card,
  },
  pill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space(1),
    paddingHorizontal: space(2.5),
    paddingVertical: space(1.25),
    borderRadius: radius.pill,
    alignSelf: 'flex-start',
  },
  emptyIcon: {
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: colors.primaryTint,
    alignItems: 'center',
    justifyContent: 'center',
  },
  display: { fontFamily: fonts.displayBold, fontSize: 21, lineHeight: 26, color: colors.text },
  h1: { fontFamily: fonts.displayBold, fontSize: 18, lineHeight: 25, color: colors.text },
  h2: { fontFamily: fonts.semibold, fontSize: 15, lineHeight: 21, color: colors.text },
  title: { fontFamily: fonts.semibold, fontSize: 15, lineHeight: 21, color: colors.text },
  body: { fontSize: 14.5, color: colors.text, lineHeight: 21 },
  muted: { fontSize: 13.5, color: colors.muted, lineHeight: 19 },
  caption: { fontSize: 12, fontFamily: fonts.medium, color: colors.muted },
  rule: { width: 36, height: 2, borderRadius: 1, backgroundColor: colors.accent, marginVertical: space(1) },
  overline: {
    fontSize: 12,
    fontWeight: '700',
    letterSpacing: 1.2,
    textTransform: 'uppercase',
    color: colors.accentInk,
  },
});

export function formatDate(iso: string) {
  const [y, m, d] = iso.split('-').map(Number);
  if (!y || !m || !d) return iso;
  return new Date(y, m - 1, d).toLocaleDateString(undefined, {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
}

export function formatTime(hhmm: string) {
  const [h, m] = hhmm.split(':').map(Number);
  if (Number.isNaN(h)) return hhmm;
  const suffix = h >= 12 ? 'PM' : 'AM';
  return `${((h + 11) % 12) + 1}:${String(m ?? 0).padStart(2, '0')} ${suffix}`;
}

export function toLocalISODate(d: Date) {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}
