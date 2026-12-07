import React from 'react';
import { Linking, Pressable, Text, View } from 'react-native';
import { googleMapsUrl } from '@/services/invitation';
import { colors, radius } from '@/constants/theme';
import type { WeddingEvent } from '@/types/domain';

/** react-native-maps has no web build; show a tappable placeholder in the web preview. */
export function EventMap({ events, height = 180 }: { events: WeddingEvent[]; height?: number }) {
  if (events.length === 0) return null;
  const e = events[0];
  return (
    <Pressable
      onPress={() => Linking.openURL(googleMapsUrl(e))}
      accessibilityRole="link"
      accessibilityLabel="Open the venue in Google Maps"
      style={{
        height,
        borderRadius: radius.md,
        backgroundColor: '#E8EFE4',
        alignItems: 'center',
        justifyContent: 'center',
        borderWidth: 1,
        borderColor: colors.border,
      }}
    >
      <Text style={{ fontSize: 30 }}>📍</Text>
      <Text style={{ color: colors.text, fontWeight: '700', marginTop: 4 }}>{e.venueName}</Text>
      <View style={{ marginTop: 2 }}>
        <Text style={{ color: colors.muted, fontSize: 13 }}>Map shows on the phone · tap to open Google Maps</Text>
      </View>
    </Pressable>
  );
}
