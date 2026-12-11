import { Ionicons } from '@expo/vector-icons';
import { type Href, useRouter } from 'expo-router';
import React, { useEffect, useState } from 'react';
import {
  Alert,
  Animated,
  Dimensions,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { colors, fonts, space } from '@/constants/theme';
import { useT } from '@/state/language';
import { useSession } from '@/state/session';
import { MatchAvatar } from './MatchCard';
import { NameWithBadge } from './VerifiedBadge';
import type { IconName } from './ui';

/**
 * The ☰ menu at the top left of every tab (founder, 2026-12-11, from the study app): a panel that slides in from
 * the left with the profile, Upgrade, Complete verification, Partner preferences and Privacy & settings, and Help,
 * Privacy policy and Terms in small text at the bottom. Items whose page isn't built yet say "Coming soon".
 */
export function MenuButton() {
  const [open, setOpen] = useState(false);
  const t = useT();
  return (
    <>
      <Pressable
        onPress={() => setOpen(true)}
        accessibilityRole="button"
        accessibilityLabel={t('Menu')}
        hitSlop={6}
        style={({ pressed }) => [s.menuBtn, pressed && { opacity: 0.7 }]}
      >
        <Ionicons name="menu" size={24} color={colors.text} />
      </Pressable>
      <SideMenu visible={open} onClose={() => setOpen(false)} />
    </>
  );
}

export function comingSoon(t: (s: string) => string) {
  const text = t('This is coming soon.');
  if (Platform.OS === 'web') window.alert(text);
  else Alert.alert(t('Coming soon'), text);
}

function SideMenu({ visible, onClose }: { visible: boolean; onClose: () => void }) {
  const router = useRouter();
  const t = useT();
  const insets = useSafeAreaInsets();
  const { activeProfile: p } = useSession();
  const width = Math.min(Dimensions.get('window').width * 0.82, 340);
  const [x] = useState(() => new Animated.Value(-width));
  const [shown, setShown] = useState(visible);
  // Mount the drawer as soon as it's asked for; it unmounts after sliding out.
  if (visible && !shown) setShown(true);

  useEffect(() => {
    Animated.timing(x, { toValue: visible ? 0 : -width, duration: 220, useNativeDriver: Platform.OS !== 'web' }).start(
      () => !visible && setShown(false),
    );
  }, [visible, width, x]);

  const go = (href: Href) => {
    onClose();
    router.push(href);
  };

  // What used to be the Profile tab (founder, 2026-12-11: the bottom bar is for everyday things only).
  const mine: { icon: IconName; label: string; onPress: () => void }[] = [
    { icon: 'person-circle-outline', label: t('My profile'), onPress: () => go('/profile') },
    { icon: 'images-outline', label: t('Photos'), onPress: () => go('/photos') },
    { icon: 'people-circle-outline', label: t('Invite family or a well-wisher'), onPress: () => go('/family/invite') },
  ];
  const main: { icon: IconName; label: string; onPress: () => void; dot?: boolean; tone?: 'gold' }[] = [
    { icon: 'diamond', label: t('Upgrade plan'), onPress: () => comingSoon(t), tone: 'gold' },
    {
      icon: 'shield-checkmark-outline',
      label: t('Complete verification'),
      onPress: () => comingSoon(t),
      dot: !p?.verifiedAt,
    },
    { icon: 'options-outline', label: t('Partner preferences'), onPress: () => go('/edit/partner') },
    { icon: 'settings-outline', label: t('Privacy & settings'), onPress: () => go('/settings') },
    { icon: 'shield-half-outline', label: t('Safety centre'), onPress: () => go('/safety') },
  ];
  const small: { label: string; onPress: () => void }[] = [
    { label: t('Help & support'), onPress: () => go('/settings/help') },
    { label: t('Privacy policy'), onPress: () => go({ pathname: '/settings/legal', params: { page: 'privacy' } }) },
    { label: t('Terms & conditions'), onPress: () => go({ pathname: '/settings/legal', params: { page: 'terms' } }) },
    { label: t('Payments & refunds'), onPress: () => go({ pathname: '/settings/legal', params: { page: 'refunds' } }) },
    {
      label: t('Grievance & escalation'),
      onPress: () => go({ pathname: '/settings/legal', params: { page: 'grievance' } }),
    },
    {
      label: t('Child safety policy'),
      onPress: () => go({ pathname: '/settings/legal', params: { page: 'child-safety' } }),
    },
  ];

  return (
    <Modal visible={shown} transparent animationType="none" onRequestClose={onClose} statusBarTranslucent>
      <Pressable style={s.scrim} onPress={onClose} accessibilityLabel={t('Close menu')} />
      <Animated.View
        style={[
          s.panel,
          {
            width,
            paddingTop: insets.top + space(4),
            paddingBottom: insets.bottom + space(3),
            transform: [{ translateX: x }],
          },
        ]}
      >
        <ScrollView contentContainerStyle={{ flexGrow: 1 }}>
          {p ? (
            <View style={s.head}>
              <Pressable onPress={() => go('/profile')} accessibilityRole="button" accessibilityLabel={t('My profile')}>
                <MatchAvatar name={p.fullName} hasPhoto={false} size={64} photoUri={p.photos?.[0]?.thumbUri} />
              </Pressable>
              <View style={{ flex: 1, gap: space(2) }}>
                <NameWithBadge verified={!!p.verifiedAt} style={s.name} numberOfLines={2}>
                  {p.fullName}
                </NameWithBadge>
                <Pressable
                  onPress={() => go('/edit-profile')}
                  accessibilityRole="button"
                  style={({ pressed }) => [s.editChip, pressed && { opacity: 0.7 }]}
                >
                  <Ionicons name="create-outline" size={15} color={colors.text} />
                  <Text style={s.editText}>{t('Edit profile')}</Text>
                </Pressable>
              </View>
            </View>
          ) : null}

          <View
            style={{
              paddingVertical: space(2),
              borderBottomWidth: 1,
              borderBottomColor: colors.border,
              marginHorizontal: space(5),
            }}
          >
            {mine.map((m) => (
              <Pressable
                key={m.label}
                onPress={m.onPress}
                accessibilityRole="button"
                style={({ pressed }) => [s.item, { paddingHorizontal: 0 }, pressed && { opacity: 0.6 }]}
              >
                <Ionicons name={m.icon} size={21} color={colors.muted} style={{ width: 36, textAlign: 'center' }} />
                <Text style={s.itemText}>{m.label}</Text>
                <Ionicons name="chevron-forward" size={18} color={colors.faint} />
              </Pressable>
            ))}
          </View>

          <View style={{ paddingVertical: space(2) }}>
            {main.map((m) => (
              <Pressable
                key={m.label}
                onPress={m.onPress}
                accessibilityRole="button"
                style={({ pressed }) => [s.item, pressed && { backgroundColor: colors.primarySoft }]}
              >
                <View style={[s.itemIcon, m.tone === 'gold' && { backgroundColor: colors.accentSoft }]}>
                  <Ionicons name={m.icon} size={19} color={m.tone === 'gold' ? colors.accentInk : colors.primary} />
                </View>
                <Text style={s.itemText}>{m.label}</Text>
                {m.dot ? <View style={s.dot} /> : null}
                <Ionicons name="chevron-forward" size={18} color={colors.faint} />
              </Pressable>
            ))}
          </View>

          <View style={{ flex: 1 }} />
          <View style={s.footer}>
            {small.map((m) => (
              <Pressable
                key={m.label}
                onPress={m.onPress}
                accessibilityRole="button"
                style={({ pressed }) => [s.smallItem, pressed && { opacity: 0.6 }]}
              >
                <Text style={s.smallText}>{m.label}</Text>
                <Ionicons name="chevron-forward" size={15} color={colors.faint} />
              </Pressable>
            ))}
          </View>
        </ScrollView>
      </Animated.View>
    </Modal>
  );
}

const s = StyleSheet.create({
  menuBtn: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
    marginLeft: -space(2),
  },
  scrim: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, backgroundColor: 'rgba(30, 20, 24, 0.4)' },
  panel: {
    position: 'absolute',
    left: 0,
    top: 0,
    bottom: 0,
    backgroundColor: colors.surface,
    borderTopRightRadius: 20,
    borderBottomRightRadius: 20,
  },
  head: {
    flexDirection: 'row',
    gap: space(3),
    alignItems: 'center',
    paddingHorizontal: space(5),
    paddingBottom: space(4),
  },
  name: { fontSize: 17, fontFamily: fonts.display, color: colors.text },
  editChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space(1.5),
    alignSelf: 'flex-start',
    paddingHorizontal: space(3),
    paddingVertical: space(1.5),
    borderRadius: 999,
    borderWidth: 1,
    borderColor: colors.border,
  },
  editText: { fontSize: 14, fontFamily: fonts.medium, color: colors.text },
  item: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space(3),
    paddingHorizontal: space(5),
    paddingVertical: space(3.5),
  },
  itemIcon: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: colors.primarySoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  itemText: { flex: 1, fontSize: 15, fontFamily: fonts.medium, color: colors.text },
  dot: { width: 8, height: 8, borderRadius: 4, backgroundColor: colors.primary },
  footer: { borderTopWidth: 1, borderTopColor: colors.border, marginHorizontal: space(5), paddingTop: space(2) },
  smallItem: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: space(2.5),
  },
  smallText: { fontSize: 13, color: colors.muted },
});
