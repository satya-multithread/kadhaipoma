import React, { useMemo, useRef, useState } from 'react';
import { PanResponder, StyleSheet, View } from 'react-native';
import { colors } from '@/constants/theme';

interface RangeSliderProps {
  min: number;
  max: number;
  step?: number;
  low: number;
  high: number;
  onChange: (low: number, high: number) => void;
  /** Read out for each thumb, e.g. "Youngest: 24". */
  labels: [string, string];
}

const THUMB = 28;

/**
 * A line with two dots to drag (founder, 2026-12-11, from the study app's search page): the low and high ends of a
 * range, such as age or height. Plain PanResponder, so it works the same on phones and the web build.
 */
export function RangeSlider({ min, max, step = 1, low, high, onChange, labels }: RangeSliderProps) {
  const [width, setWidth] = useState(0);
  const latest = useRef({ low, high, onChange, width });
  latest.current = { low, high, onChange, width };
  const span = max - min;

  const pos = (v: number, w: number) => ((v - min) / span) * w;
  const valueAt = (x: number, w: number) => {
    const raw = min + (Math.max(0, Math.min(w, x)) / Math.max(1, w)) * span;
    return Math.round(raw / step) * step;
  };

  const thumb = (which: 'low' | 'high') => {
    let start = 0;
    return PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onMoveShouldSetPanResponder: () => true,
      onPanResponderTerminationRequest: () => false,
      onPanResponderGrant: () => {
        const l = latest.current;
        start = pos(which === 'low' ? l.low : l.high, l.width);
      },
      onPanResponderMove: (_e, g) => {
        const l = latest.current;
        const v = valueAt(start + g.dx, l.width);
        if (which === 'low') l.onChange(Math.min(v, l.high), l.high);
        else l.onChange(l.low, Math.max(v, l.low));
      },
    });
  };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const lowPan = useMemo(() => thumb('low'), [min, max, step]);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const highPan = useMemo(() => thumb('high'), [min, max, step]);

  const left = pos(low, width);
  const right = pos(high, width);

  return (
    <View style={s.wrap} onLayout={(e) => setWidth(e.nativeEvent.layout.width - THUMB)}>
      <View style={s.track} />
      <View style={[s.fill, { left: left + THUMB / 2, width: Math.max(0, right - left) }]} />
      <View
        {...lowPan.panHandlers}
        accessibilityRole="adjustable"
        accessibilityLabel={labels[0]}
        style={[s.thumb, { left }]}
        hitSlop={12}
      />
      <View
        {...highPan.panHandlers}
        accessibilityRole="adjustable"
        accessibilityLabel={labels[1]}
        style={[s.thumb, { left: right }]}
        hitSlop={12}
      />
    </View>
  );
}

const s = StyleSheet.create({
  wrap: { height: 44, justifyContent: 'center' },
  track: { position: 'absolute', left: THUMB / 2, right: THUMB / 2, height: 4, borderRadius: 2, backgroundColor: colors.border },
  fill: { position: 'absolute', height: 4, borderRadius: 2, backgroundColor: colors.primary },
  thumb: {
    position: 'absolute',
    width: THUMB,
    height: THUMB,
    borderRadius: THUMB / 2,
    backgroundColor: colors.surface,
    borderWidth: 2,
    borderColor: colors.primary,
    shadowColor: '#000',
    shadowOpacity: 0.15,
    shadowRadius: 4,
    shadowOffset: { width: 0, height: 2 },
    elevation: 3,
  },
});
