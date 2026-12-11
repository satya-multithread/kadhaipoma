import { Ionicons } from '@expo/vector-icons';
import React, { useState } from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Button, styles } from '@/components/ui';
import { colors, fonts, radius, space } from '@/constants/theme';
import { useT } from '@/state/language';

/** How one Inbox tab is narrowed and ordered (each tab keeps its own). */
export interface InboxFilter {
  sort: 'newest' | 'oldest' | 'porutham';
  photo: boolean;
  verified: boolean;
  /** Porutham 6 or more out of 10. */
  porutham: boolean;
  city: string | null;
  /** Accepted / Active chats: who sent the invite. */
  who: 'all' | 'them' | 'us';
}

export const NO_INBOX_FILTER: InboxFilter = {
  sort: 'newest',
  photo: false,
  verified: false,
  porutham: false,
  city: null,
  who: 'all',
};

export const inboxFilterCount = (f: InboxFilter) =>
  (f.sort !== 'newest' ? 1 : 0) +
  (f.photo ? 1 : 0) +
  (f.verified ? 1 : 0) +
  (f.porutham ? 1 : 0) +
  (f.city ? 1 : 0) +
  (f.who !== 'all' ? 1 : 0);

interface Props {
  visible: boolean;
  value: InboxFilter;
  /** The cities in this tab's list, for the City choices (hidden when there are fewer than two). */
  cities: string[];
  showWho: boolean;
  onClose: () => void;
  onApply: (f: InboxFilter) => void;
  /** How many rows a filter would leave, for the "Show 4" button. */
  countFor: (f: InboxFilter) => number;
}

/** The Inbox Filter sheet: Sort by, Show only, City and (accepted) Who sent it. Applied with "Show n". */
export function InboxFilterSheet({ visible, value, cities, showWho, onClose, onApply, countFor }: Props) {
  const t = useT();
  // Mounted fresh each time it opens (the Inbox renders it only while open), so it starts from the tab's filter.
  const [f, setF] = useState(value);
  const set = (p: Partial<InboxFilter>) => setF((cur) => ({ ...cur, ...p }));
  const n = countFor(f);

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <Pressable style={s.backdrop} onPress={onClose} accessibilityLabel={t('Close')} />
      <View style={s.sheet}>
        <View style={s.handle} />
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
          <Text style={styles.title}>{t('Filter')}</Text>
          <Pressable onPress={onClose} accessibilityRole="button" accessibilityLabel={t('Close')} hitSlop={10}>
            <Ionicons name="close" size={22} color={colors.muted} />
          </Pressable>
        </View>
        <ScrollView style={{ maxHeight: 460 }} contentContainerStyle={{ gap: space(5), paddingVertical: space(4) }}>
          <Group title={t('Sort by')}>
            <Chip label={t('Newest first')} on={f.sort === 'newest'} onPress={() => set({ sort: 'newest' })} />
            <Chip label={t('Oldest first')} on={f.sort === 'oldest'} onPress={() => set({ sort: 'oldest' })} />
            <Chip label={t('Best porutham')} on={f.sort === 'porutham'} onPress={() => set({ sort: 'porutham' })} />
          </Group>
          <Group title={t('Show only')}>
            <Chip label={t('With photo')} icon="image-outline" on={f.photo} onPress={() => set({ photo: !f.photo })} />
            <Chip
              label={t('Verified')}
              icon="shield-checkmark-outline"
              on={f.verified}
              onPress={() => set({ verified: !f.verified })}
            />
            <Chip
              label={t('Porutham 6+')}
              icon="star-outline"
              on={f.porutham}
              onPress={() => set({ porutham: !f.porutham })}
            />
          </Group>
          {showWho && (
            <Group title={t('Who sent the invite')}>
              <Chip label={t('Everyone')} on={f.who === 'all'} onPress={() => set({ who: 'all' })} />
              <Chip label={t('They invited us')} on={f.who === 'them'} onPress={() => set({ who: 'them' })} />
              <Chip label={t('We invited them')} on={f.who === 'us'} onPress={() => set({ who: 'us' })} />
            </Group>
          )}
          {cities.length > 1 && (
            <Group title={t('City')}>
              <Chip label={t('Any')} on={f.city == null} onPress={() => set({ city: null })} />
              {cities.map((c) => (
                <Chip key={c} label={t(c)} on={f.city === c} onPress={() => set({ city: c })} />
              ))}
            </Group>
          )}
        </ScrollView>
        <View style={{ flexDirection: 'row', gap: space(3) }}>
          <Button title={t('Reset')} variant="secondary" onPress={() => setF(NO_INBOX_FILTER)} style={{ flex: 1 }} />
          <Button title={t('Show {n}', { n })} onPress={() => onApply(f)} disabled={n === 0} style={{ flex: 1.6 }} />
        </View>
      </View>
    </Modal>
  );
}

function Group({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <View style={{ gap: space(2) }}>
      <Text style={s.groupTitle}>{title}</Text>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space(2) }}>{children}</View>
    </View>
  );
}

function Chip({
  label,
  on,
  onPress,
  icon,
}: {
  label: string;
  on: boolean;
  onPress: () => void;
  icon?: React.ComponentProps<typeof Ionicons>['name'];
}) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityState={{ selected: on }}
      style={[s.chip, on && { backgroundColor: colors.primary, borderColor: colors.primary }]}
    >
      {icon && <Ionicons name={on ? 'checkmark' : icon} size={15} color={on ? '#fff' : colors.primary} />}
      <Text style={[s.chipText, on && { color: '#fff' }]}>{label}</Text>
    </Pressable>
  );
}

const s = StyleSheet.create({
  backdrop: { flex: 1, backgroundColor: 'rgba(37,22,26,0.35)' },
  sheet: {
    backgroundColor: colors.bg,
    padding: space(5),
    paddingTop: space(3),
    paddingBottom: space(8),
    borderTopLeftRadius: radius.lg,
    borderTopRightRadius: radius.lg,
  },
  handle: {
    alignSelf: 'center',
    width: 40,
    height: 4,
    borderRadius: 2,
    backgroundColor: colors.border,
    marginBottom: space(4),
  },
  groupTitle: {
    fontSize: 13,
    fontFamily: fonts.semibold,
    color: colors.muted,
    textTransform: 'uppercase',
    letterSpacing: 0.6,
  },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space(1.5),
    minHeight: 40,
    paddingHorizontal: space(3.5),
    borderRadius: radius.pill,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
  },
  chipText: { fontSize: 14, fontFamily: fonts.medium, color: colors.text },
});
