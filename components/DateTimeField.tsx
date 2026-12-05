import DateTimePicker from '@react-native-community/datetimepicker';
import React, { useState } from 'react';
import { Platform, Pressable, Text, View } from 'react-native';
import { colors, space } from '@/constants/theme';
import { formatDate, formatTime, styles, toLocalISODate } from './ui';

/** Native date/time field: tap to open the OS picker. Value is YYYY-MM-DD or HH:mm. */
export function DateTimeField({
  label,
  mode,
  value,
  onChange,
  maximumDate,
}: {
  label: string;
  mode: 'date' | 'time';
  value: string;
  onChange: (v: string) => void;
  maximumDate?: Date;
}) {
  const [open, setOpen] = useState(false);
  const current = toDate(mode, value);

  return (
    <View style={{ marginBottom: space(4) }}>
      <Text style={styles.label}>{label}</Text>
      <Pressable style={styles.input} onPress={() => setOpen((o) => !o)} accessibilityRole="button">
        <Text style={{ fontSize: 16, color: value ? colors.text : colors.muted }}>
          {value
            ? mode === 'date'
              ? formatDate(value)
              : formatTime(value)
            : mode === 'date'
              ? 'Select date'
              : 'Select time'}
        </Text>
      </Pressable>
      {open && (
        <DateTimePicker
          value={current}
          mode={mode}
          display={Platform.OS === 'ios' ? 'spinner' : 'default'}
          maximumDate={maximumDate}
          onValueChange={(_e, d) => {
            if (Platform.OS !== 'ios') setOpen(false);
            onChange(mode === 'date' ? toLocalISODate(d) : `${pad(d.getHours())}:${pad(d.getMinutes())}`);
          }}
          onDismiss={() => setOpen(false)}
        />
      )}
    </View>
  );
}

const pad = (n: number) => String(n).padStart(2, '0');

function toDate(mode: 'date' | 'time', v: string) {
  if (!v) return mode === 'date' ? new Date(1998, 0, 1) : new Date(2000, 0, 1, 6, 0);
  if (mode === 'date') {
    const [y, m, d] = v.split('-').map(Number);
    return new Date(y, m - 1, d);
  }
  const [h, mi] = v.split(':').map(Number);
  return new Date(2000, 0, 1, h, mi);
}
