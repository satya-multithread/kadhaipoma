import React from 'react';
import { StyleSheet, View } from 'react-native';
import MapView, { Marker } from 'react-native-maps';
import { radius } from '@/constants/theme';
import type { WeddingEvent } from '@/types/domain';

/**
 * Map of one or more wedding venues.
 * Android needs a Google Maps API key in app.json (android.config.googleMaps.apiKey)
 * for a dev/production build; iOS uses Apple Maps unless provider="google" is set.
 */
export function EventMap({ events, height = 180 }: { events: WeddingEvent[]; height?: number }) {
  if (events.length === 0) return null;
  const first = events[0].coords;
  return (
    <View style={[s.wrap, { height }]}>
      <MapView style={StyleSheet.absoluteFill} initialRegion={{ ...first, latitudeDelta: 0.08, longitudeDelta: 0.08 }}>
        {events.map((e) => (
          <Marker
            key={e.id}
            coordinate={e.coords}
            title={e.venueName}
            description={`${e.brideName} & ${e.groomName}`}
          />
        ))}
      </MapView>
    </View>
  );
}

const s = StyleSheet.create({ wrap: { borderRadius: radius.md, overflow: 'hidden' } });
