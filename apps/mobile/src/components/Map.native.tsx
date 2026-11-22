import React from 'react';
import { StyleProp, ViewStyle } from 'react-native';
import MapView, { Marker } from 'react-native-maps';
import type { MapMarker } from './Map';

export function MapPanel({ markers = [], center, onMarkerPress, style }: { markers?: MapMarker[]; center: { latitude: number; longitude: number }; onMarkerPress?: (id: string) => void; style?: StyleProp<ViewStyle> }) {
  return (
    <MapView style={[{ borderRadius: 20, overflow: 'hidden' }, style]} initialRegion={{ ...center, latitudeDelta: 0.06, longitudeDelta: 0.06 }}>
      {markers.map((m) => (
        <Marker key={m.id} coordinate={{ latitude: m.latitude, longitude: m.longitude }} title={m.title} onPress={() => onMarkerPress?.(m.id)} />
      ))}
    </MapView>
  );
}
