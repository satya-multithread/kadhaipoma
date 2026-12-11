import { Ionicons } from '@expo/vector-icons';
import React from 'react';
import { Platform, Pressable, StyleSheet, Switch, Text, View } from 'react-native';
import { colors, radius, space } from '@/constants/theme';
import type { IconName } from './ui';

/** A short titled group of rows on the Settings page (docs/DESIGN.md: few words, clear targets). */
export function SettingsGroup({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <View style={{ gap: space(2) }}>
      <Text style={s.groupTitle}>{title}</Text>
      <View style={s.group}>{children}</View>
    </View>
  );
}

interface SettingsRowProps {
  icon: IconName;
  label: string;
  /** A short line under the label. */
  detail?: string;
  /** Opens another screen (shows a chevron). */
  onPress?: () => void;
  /** A switch instead of a chevron. */
  value?: boolean;
  onValueChange?: (on: boolean) => void;
  /** Something else on the right (e.g. the language toggle). */
  right?: React.ReactNode;
  danger?: boolean;
  disabled?: boolean;
  last?: boolean;
}

export function SettingsRow({
  icon,
  label,
  detail,
  onPress,
  value,
  onValueChange,
  right,
  danger,
  disabled,
  last,
}: SettingsRowProps) {
  const isSwitch = onValueChange != null;
  const tint = danger ? colors.danger : colors.primary;
  const body = (
    <>
      <Ionicons name={icon} size={20} color={tint} />
      <View style={{ flex: 1 }}>
        <Text style={[s.label, danger && { color: colors.danger }]}>{label}</Text>
        {detail ? <Text style={s.detail}>{detail}</Text> : null}
      </View>
      {isSwitch ? (
        <Switch
          value={!!value}
          onValueChange={onValueChange}
          disabled={disabled}
          trackColor={{ true: colors.primary, false: colors.border }}
          thumbColor="#fff"
          // react-native-web colours the "on" knob separately (teal by default)
          {...(Platform.OS === 'web' ? ({ activeThumbColor: '#fff' } as object) : {})}
          accessibilityLabel={label}
        />
      ) : right ? (
        right
      ) : onPress ? (
        <Ionicons name="chevron-forward" size={18} color={colors.faint} />
      ) : null}
    </>
  );
  if (onPress && !isSwitch) {
    return (
      <Pressable
        onPress={onPress}
        disabled={disabled}
        accessibilityRole="button"
        accessibilityLabel={label}
        style={({ pressed }) => [s.row, !last && s.divider, pressed && { backgroundColor: colors.bg }]}
      >
        {body}
      </Pressable>
    );
  }
  return <View style={[s.row, !last && s.divider, disabled && { opacity: 0.5 }]}>{body}</View>;
}

const s = StyleSheet.create({
  groupTitle: {
    fontSize: 13,
    fontWeight: '700',
    color: colors.muted,
    textTransform: 'uppercase',
    letterSpacing: 0.6,
    marginLeft: space(1),
  },
  group: {
    backgroundColor: colors.surface,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    overflow: 'hidden',
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space(3),
    minHeight: 56,
    paddingHorizontal: space(4),
    paddingVertical: space(2.5),
  },
  divider: { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.border },
  label: { fontSize: 15, fontWeight: '600', color: colors.text },
  detail: { fontSize: 13, color: colors.muted, marginTop: 2 },
});
