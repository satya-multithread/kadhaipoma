import React, { useEffect, useRef, useState } from 'react';
import { Pressable, StyleSheet, Text, TextInput, type TextInputInstance, View } from 'react-native';
import { colors, radius, space } from '@/constants/theme';
import { styles } from './ui';

/**
 * Typed date and time fields: separate boxes for day / month / year and hour : minute plus AM / PM.
 * Used instead of scroll wheels, which are easy to change by mistake (founder feedback, 2026-12-05).
 * Values are YYYY-MM-DD and HH:mm (24-hour), or '' while incomplete or invalid.
 */

const pad = (n: number) => String(n).padStart(2, '0');
const digits = (t: string, max: number) => t.replace(/\D/g, '').slice(0, max);

interface DateInputProps {
  label: string;
  value: string;
  onChange: (iso: string) => void;
  /** Latest allowed date, e.g. today for a birth date. */
  maximumDate?: Date;
  minimumYear?: number;
}

export function DateInput({ label, value, onChange, maximumDate, minimumYear = 1940 }: DateInputProps) {
  const [y0, m0, d0] = value ? value.split('-') : ['', '', ''];
  const [day, setDay] = useState(d0 ?? '');
  const [month, setMonth] = useState(m0 ?? '');
  const [year, setYear] = useState(y0 ?? '');
  const monthRef = useRef<TextInputInstance>(null);
  const yearRef = useRef<TextInputInstance>(null);

  // Keep the boxes in step when the value is set from outside (e.g. read from an invitation).
  useEffect(() => {
    if (!value) return;
    const [y, m, d] = value.split('-');
    setDay(d);
    setMonth(m);
    setYear(y);
  }, [value]);

  const d = Number(day);
  const m = Number(month);
  const y = Number(year);
  const complete = day.length > 0 && month.length > 0 && year.length === 4;
  const date = complete ? new Date(y, m - 1, d) : null;
  const real = !!date && date.getFullYear() === y && date.getMonth() === m - 1 && date.getDate() === d;
  const tooLate = real && maximumDate && date! > maximumDate;
  const tooEarly = real && y < minimumYear;
  const valid = real && !tooLate && !tooEarly;

  useEffect(() => {
    const next = valid ? `${y}-${pad(m)}-${pad(d)}` : '';
    if (next !== value) onChange(next);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [day, month, year]);

  const message = !complete
    ? 'Day, month and year, e.g. 14 / 03 / 1996'
    : !real
      ? 'That date doesn’t exist. Please check the day and month.'
      : tooLate
        ? 'That date is in the future.'
        : tooEarly
          ? `Please enter a year after ${minimumYear}.`
          : date!.toLocaleDateString(undefined, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });

  return (
    <View style={{ marginBottom: space(4) }}>
      <Text style={styles.label}>{label}</Text>
      <View style={s.row}>
        <Box
          value={day}
          placeholder="DD"
          width={64}
          maxLength={2}
          label={`${label}: day`}
          onChangeText={(t) => {
            const v = digits(t, 2);
            setDay(v);
            if (v.length === 2) monthRef.current?.focus();
          }}
        />
        <Text style={s.sep}>/</Text>
        <Box
          ref={monthRef}
          value={month}
          placeholder="MM"
          width={64}
          maxLength={2}
          label={`${label}: month`}
          onChangeText={(t) => {
            const v = digits(t, 2);
            setMonth(v);
            if (v.length === 2) yearRef.current?.focus();
          }}
        />
        <Text style={s.sep}>/</Text>
        <Box
          ref={yearRef}
          value={year}
          placeholder="YYYY"
          width={88}
          maxLength={4}
          label={`${label}: year`}
          onChangeText={(t) => setYear(digits(t, 4))}
        />
      </View>
      <Text style={[styles.hint, complete && !valid && { color: colors.primary }, valid && { color: colors.success }]}>
        {valid ? `✓ ${message}` : message}
      </Text>
    </View>
  );
}

interface TimeInputProps {
  label: string;
  value: string;
  onChange: (hhmm: string) => void;
}

export function TimeInput({ label, value, onChange }: TimeInputProps) {
  const init = parse(value);
  const [hour, setHour] = useState(init.hour);
  const [minute, setMinute] = useState(init.minute);
  const [period, setPeriod] = useState<'AM' | 'PM' | null>(init.period);
  const minuteRef = useRef<TextInputInstance>(null);

  useEffect(() => {
    if (!value) return;
    const p = parse(value);
    setHour(p.hour);
    setMinute(p.minute);
    setPeriod(p.period);
  }, [value]);

  const h = Number(hour);
  const mi = Number(minute);
  const complete = hour.length > 0 && minute.length === 2 && period != null;
  const valid = complete && h >= 1 && h <= 12 && mi >= 0 && mi <= 59;

  useEffect(() => {
    const h24 = period === 'PM' ? (h % 12) + 12 : h % 12;
    const next = valid ? `${pad(h24)}:${pad(mi)}` : '';
    if (next !== value) onChange(next);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [hour, minute, period]);

  const message = !complete
    ? 'Hour and minute, then AM or PM, e.g. 06 : 45 AM'
    : !valid
      ? 'Please check the time: hour 1–12, minute 00–59.'
      : `✓ ${h}:${pad(mi)} ${period === 'AM' ? 'in the morning' : h < 4 || h === 12 ? 'in the afternoon' : 'in the evening'}`;

  return (
    <View style={{ marginBottom: space(4) }}>
      <Text style={styles.label}>{label}</Text>
      <View style={s.row}>
        <Box
          value={hour}
          placeholder="HH"
          width={64}
          maxLength={2}
          label={`${label}: hour`}
          onChangeText={(t) => {
            const v = digits(t, 2);
            setHour(v);
            if (v.length === 2) minuteRef.current?.focus();
          }}
        />
        <Text style={s.sep}>:</Text>
        <Box
          ref={minuteRef}
          value={minute}
          placeholder="MM"
          width={64}
          maxLength={2}
          label={`${label}: minute`}
          onChangeText={(t) => setMinute(digits(t, 2))}
        />
        <View style={s.toggle}>
          {(['AM', 'PM'] as const).map((p) => (
            <Pressable
              key={p}
              onPress={() => setPeriod(p)}
              accessibilityRole="button"
              accessibilityState={{ selected: period === p }}
              style={[s.half, period === p && s.halfOn]}
            >
              <Text style={[s.halfText, period === p && { color: '#fff' }]}>{p}</Text>
            </Pressable>
          ))}
        </View>
      </View>
      <Text style={[styles.hint, complete && !valid && { color: colors.primary }, valid && { color: colors.success }]}>
        {message}
      </Text>
    </View>
  );
}

function parse(v: string): { hour: string; minute: string; period: 'AM' | 'PM' | null } {
  if (!v) return { hour: '', minute: '', period: null };
  const [h, m] = v.split(':').map(Number);
  return { hour: String(((h + 11) % 12) + 1), minute: pad(m), period: h >= 12 ? 'PM' : 'AM' };
}

interface BoxProps {
  value: string;
  placeholder: string;
  width: number;
  maxLength: number;
  label: string;
  onChangeText: (t: string) => void;
}

const Box = React.forwardRef<TextInputInstance, BoxProps>(function Box(
  { value, placeholder, width, maxLength, label, onChangeText },
  ref,
) {
  return (
    <TextInput
      ref={ref}
      value={value}
      onChangeText={onChangeText}
      placeholder={placeholder}
      placeholderTextColor={colors.faint}
      keyboardType="number-pad"
      maxLength={maxLength}
      accessibilityLabel={label}
      selectTextOnFocus
      style={[styles.input, s.box, { width }]}
    />
  );
});

const s = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: space(2) },
  box: { textAlign: 'center', fontSize: 18, fontWeight: '600', letterSpacing: 1 },
  sep: { fontSize: 20, color: colors.faint },
  toggle: {
    flexDirection: 'row',
    marginLeft: space(2),
    borderRadius: radius.sm,
    borderWidth: 1,
    borderColor: colors.border,
    overflow: 'hidden',
  },
  half: { paddingHorizontal: space(3.5), paddingVertical: space(3), backgroundColor: colors.surface },
  halfOn: { backgroundColor: colors.primary },
  halfText: { fontSize: 15, fontWeight: '700', color: colors.text },
});
