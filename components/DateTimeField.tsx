import { Ionicons } from '@expo/vector-icons';
import DateTimePicker, { DateTimePickerAndroid } from '@react-native-community/datetimepicker';
import React, { useState } from 'react';
import { Modal, Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { colors, fonts, radius, space } from '@/constants/theme';
import { describe } from './dateTimeText';
import { styles } from './ui';
import { useLanguage } from '@/state/language';

/**
 * Date or time field using the phone's own picker, so only real dates and times can be chosen.
 * Tap the field → Android opens its calendar or clock dialog (OK / Cancel); iPhone opens a sheet with the standard
 * wheels and Cancel / Done, so nothing changes until the person confirms. The chosen value is read back in words.
 * Value: YYYY-MM-DD or HH:mm (24-hour), '' when not chosen yet.
 */
interface DateTimeFieldProps {
  label: string;
  mode: 'date' | 'time';
  value: string;
  onChange: (v: string) => void;
  maximumDate?: Date;
  minimumDate?: Date;
  /** Where the picker opens when nothing is chosen yet. */
  initial?: Date;
}

export function DateTimeField({ label, mode, value, onChange, maximumDate, minimumDate, initial }: DateTimeFieldProps) {
  const [open, setOpen] = useState(false);
  const { lang, t } = useLanguage();
  const [draft, setDraft] = useState<Date>(() => toDate(mode, value, initial));
  const insets = useSafeAreaInsets();

  function openPicker() {
    const start = toDate(mode, value, initial);
    if (Platform.OS === 'android') {
      DateTimePickerAndroid.open({
        value: start,
        mode,
        display: mode === 'date' ? 'calendar' : 'clock',
        is24Hour: false,
        maximumDate,
        minimumDate,
        onValueChange: (_e, d) => onChange(fromDate(mode, d)),
      });
      return;
    }
    setDraft(start);
    setOpen(true);
  }

  const shown = value ? describe(mode, value, lang) : null;

  return (
    <View style={{ marginBottom: space(4) }}>
      <Text style={styles.label}>{label}</Text>
      <Pressable
        onPress={openPicker}
        accessibilityRole="button"
        accessibilityLabel={`${label}${shown ? `: ${shown}` : ''}. Tap to choose.`}
        style={({ pressed }) => [styles.input, s.field, pressed && { opacity: 0.85 }]}
      >
        <Ionicons name={mode === 'date' ? 'calendar-outline' : 'time-outline'} size={20} color={colors.primary} />
        <Text style={[s.value, !shown && { color: colors.faint }]}>
          {shown ?? t(mode === 'date' ? 'Tap to choose the date' : 'Tap to choose the time')}
        </Text>
        <Ionicons name="chevron-forward" size={18} color={colors.faint} />
      </Pressable>

      {Platform.OS === 'ios' && (
        <Modal visible={open} transparent animationType="slide" onRequestClose={() => setOpen(false)}>
          <Pressable style={s.backdrop} onPress={() => setOpen(false)} accessibilityLabel={t('Cancel')} />
          <View style={[s.sheet, { paddingBottom: space(4) + insets.bottom }]}>
            <View style={s.bar}>
              <Pressable onPress={() => setOpen(false)} accessibilityRole="button" hitSlop={10}>
                <Text style={s.cancel}>{t('Cancel')}</Text>
              </Pressable>
              <Text style={s.title}>{label}</Text>
              <Pressable
                onPress={() => {
                  onChange(fromDate(mode, draft));
                  setOpen(false);
                }}
                accessibilityRole="button"
                hitSlop={10}
              >
                <Text style={s.done}>{t('Done')}</Text>
              </Pressable>
            </View>
            <DateTimePicker
              value={draft}
              mode={mode}
              display="spinner"
              themeVariant="light"
              textColor={colors.text}
              maximumDate={maximumDate}
              minimumDate={minimumDate}
              onValueChange={(_e, d) => setDraft(d)}
              style={{ alignSelf: 'stretch' }}
            />
            <Text style={s.preview}>{describe(mode, fromDate(mode, draft), lang)}</Text>
          </View>
        </Modal>
      )}
    </View>
  );
}

const pad = (n: number) => String(n).padStart(2, '0');

function fromDate(mode: 'date' | 'time', d: Date) {
  return mode === 'date'
    ? `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
    : `${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

function toDate(mode: 'date' | 'time', v: string, initial?: Date) {
  if (!v) return initial ?? (mode === 'date' ? new Date(1995, 0, 1) : new Date(2000, 0, 1, 6, 0));
  if (mode === 'date') {
    const [y, m, d] = v.split('-').map(Number);
    return new Date(y, m - 1, d);
  }
  const [h, mi] = v.split(':').map(Number);
  return new Date(2000, 0, 1, h, mi);
}

const s = StyleSheet.create({
  field: { flexDirection: 'row', alignItems: 'center', gap: space(3), minHeight: 52 },
  value: { flex: 1, fontSize: 16, color: colors.text },
  backdrop: { flex: 1, backgroundColor: 'rgba(20,10,12,0.45)' },
  sheet: {
    backgroundColor: colors.surface,
    borderTopLeftRadius: radius.lg,
    borderTopRightRadius: radius.lg,
    paddingHorizontal: space(4),
    paddingTop: space(3),
  },
  bar: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingVertical: space(2) },
  title: { fontFamily: fonts.displayBold, fontSize: 18, color: colors.text },
  cancel: { fontSize: 16, color: colors.muted, fontWeight: '600' },
  done: { fontSize: 16, color: colors.primary, fontWeight: '800' },
  preview: { textAlign: 'center', fontSize: 15, color: colors.accentInk, fontWeight: '600', marginTop: space(1) },
});
