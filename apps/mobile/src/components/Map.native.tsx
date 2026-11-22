import React from 'react';
import { StyleProp, View, ViewStyle } from 'react-native';
import MapView, { Marker } from 'react-native-maps';
import { Image } from 'expo-image';
import { ringColors } from '@/theme/tokens';
import { thumb } from '@/lib/api';
import type { MapMarker } from './Map';

/** Artifact .map .pin: 44px photo circle with a ring, white 2px border and a 3x10 ink stem. */
function SalonPin({ image }: { image?: string | null }) {
  return (
    <View style={{ alignItems: 'center' }}>
      <View style={{ width: 44, height: 44, borderRadius: 22, padding: 3, backgroundColor: ringColors[0] }}>
        <View style={{ flex: 1, borderRadius: 22, borderWidth: 2, borderColor: '#fff', overflow: 'hidden', backgroundColor: ringColors[1] }}>
          {image && <Image source={{ uri: thumb(image, 44)! }} style={{ width: '100%', height: '100%' }} contentFit="cover" />}
        </View>
      </View>
      <View style={{ width: 3, height: 10, borderRadius: 2, backgroundColor: '#1d1730' }} />
    </View>
  );
}

export function MapPanel({ markers = [], center, onMarkerPress, style }: { markers?: MapMarker[]; center: { latitude: number; longitude: number }; onMarkerPress?: (id: string) => void; style?: StyleProp<ViewStyle> }) {
  return (
    <MapView style={[{ borderRadius: 20, overflow: 'hidden' }, style]} initialRegion={{ ...center, latitudeDelta: 0.06, longitudeDelta: 0.06 }}>
      {markers.map((m) => (
        <Marker key={m.id} coordinate={{ latitude: m.latitude, longitude: m.longitude }} title={m.title} anchor={{ x: 0.5, y: 1 }} tracksViewChanges={false} onPress={() => onMarkerPress?.(m.id)}>
          <SalonPin image={m.image} />
        </Marker>
      ))}
    </MapView>
  );
}
