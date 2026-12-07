import { Ionicons } from '@expo/vector-icons';
import React, { useState } from 'react';
import { Modal, Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { colors, fonts, radius, space } from '@/constants/theme';
import { useT } from '@/state/language';
import { useSession } from '@/state/session';
import { MatchAvatar } from './MatchCard';

/**
 * "Acting for": for a family member who runs more than one profile (e.g. a daughter's and a son's). Shows the
 * active profile's name at the top of each tab with a small chevron; tapping opens a sheet to switch. Matches,
 * invites, favourites and settings all follow the active profile (state/session.tsx). Hidden with one profile.
 */
export function ActingForSwitcher() {
  const t = useT();
  const insets = useSafeAreaInsets();
  const { profiles, activeProfile, setActiveProfileId } = useSession();
  const [open, setOpen] = useState(false);
  if (profiles.length < 2 || !activeProfile) return null;
  const first = activeProfile.fullName.split(' ')[0];

  return (
    <>
      <Pressable
        onPress={() => setOpen(true)}
        accessibilityRole="button"
        accessibilityLabel={t('Acting for {name}. Switch profile', { name: first })}
        hitSlop={8}
        style={({ pressed }) => [s.trigger, pressed && { opacity: 0.7 }]}
      >
        <Text style={s.triggerSmall}>{t('Acting for')}</Text>
        <Text style={s.triggerName} numberOfLines={1}>
          {first}
        </Text>
        <Ionicons name="chevron-down" size={14} color={colors.gold} />
      </Pressable>

      <Modal visible={open} transparent animationType="fade" onRequestClose={() => setOpen(false)}>
        <Pressable style={s.backdrop} onPress={() => setOpen(false)} accessibilityLabel={t('Close')} />
        <View style={[s.sheet, { paddingBottom: insets.bottom + space(4) }]}>
          <View style={s.handle} />
          <Text style={s.title}>{t('Switch profile')}</Text>
          <Text style={[s.muted, { marginBottom: space(2) }]}>
            {t('Matches, invites, favourites and settings follow the profile you pick.')}
          </Text>
          {profiles.map((p) => {
            const on = p.id === activeProfile.id;
            return (
              <Pressable
                key={p.id}
                onPress={() => {
                  setActiveProfileId(p.id);
                  setOpen(false);
                }}
                accessibilityRole="radio"
                accessibilityState={{ checked: on }}
                style={({ pressed }) => [s.row, on && s.rowOn, pressed && { opacity: 0.8 }]}
              >
                <MatchAvatar name={p.fullName} hasPhoto={false} size={44} photoUri={p.photos?.[0]?.thumbUri} />
                <View style={{ flex: 1 }}>
                  <Text style={s.name}>{p.fullName}</Text>
                  <Text style={s.muted}>{t(p.gender === 'female' ? 'Bride' : 'Groom')}</Text>
                </View>
                {on && <Ionicons name="checkmark-circle" size={22} color={colors.primary} />}
              </Pressable>
            );
          })}
        </View>
      </Modal>
    </>
  );
}

const s = StyleSheet.create({
  trigger: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    gap: space(1.5),
    minHeight: 32,
    paddingHorizontal: space(3),
    marginBottom: space(2),
    borderRadius: radius.pill,
    borderWidth: 1,
    borderColor: 'rgba(227,194,122,0.45)',
    backgroundColor: 'rgba(255,255,255,0.08)',
  },
  triggerSmall: { color: colors.ivorySoft, fontSize: 12 },
  triggerName: { color: colors.gold, fontSize: 14, fontWeight: '700', maxWidth: 160 },
  backdrop: { ...StyleSheet.absoluteFill, backgroundColor: 'rgba(20,10,12,0.45)' },
  sheet: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    padding: space(4),
    gap: space(2),
    borderTopLeftRadius: radius.lg,
    borderTopRightRadius: radius.lg,
    backgroundColor: colors.bg,
  },
  handle: { alignSelf: 'center', width: 40, height: 4, borderRadius: 2, backgroundColor: colors.border, marginBottom: space(2) },
  title: { fontFamily: fonts.display, fontSize: 24, color: colors.text },
  muted: { fontSize: 14, color: colors.muted },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space(3),
    minHeight: 60,
    padding: space(3),
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
  },
  rowOn: { borderColor: colors.primary, backgroundColor: colors.primarySoft },
  name: { fontSize: 16, fontWeight: '700', color: colors.text },
});
