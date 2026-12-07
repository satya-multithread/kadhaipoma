import { Ionicons } from '@expo/vector-icons';
import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { colors, radius, space } from '@/constants/theme';
import { useT } from '@/state/language';
import { styles } from './ui';

/** In Favourites and Invites, in place of a profile that paused or married: name and "No longer available". */
export function UnavailableRow({ name }: { name: string }) {
  const t = useT();
  return (
    <View style={s.row} accessible accessibilityLabel={`${name}, ${t('No longer available')}`}>
      <Ionicons name="eye-off-outline" size={20} color={colors.faint} />
      <Text style={[styles.body, { flex: 1, color: colors.muted }]}>
        <Text style={{ fontWeight: '700' }}>{name}</Text> · {t('No longer available')}
      </Text>
    </View>
  );
}

const s = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space(3),
    minHeight: 56,
    paddingHorizontal: space(4),
    borderRadius: radius.md,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderStyle: 'dashed',
  },
});
