import React, { useState } from 'react';
import { StyleProp, Text, View, ViewStyle } from 'react-native';
import { Camera, Map as MapLibre, Marker, type StyleSpecification } from '@maplibre/maplibre-react-native';
import { Image } from 'expo-image';
import { Icon } from '@/components/Icon';
import { useTheme } from '@/theme/ThemeContext';
import { ringColors } from '@/theme/tokens';
import { thumb } from '@/lib/api';
import { MAP_BG, mapStyle } from '@/lib/mapStyle';
import type { MapMarker } from './Map';

/**
 * Same map as the salon (business) app: MapLibre Native drawing OpenFreeMap "positron" tiles (OpenStreetMap data), recoloured warm cream by
 * src/lib/mapStyle.ts. No Google or Apple base map, no API key. The attribution is drawn by us (OsmCredit).
 */
function OsmCredit() {
  return <View pointerEvents="none" style={{ position: 'absolute', right: 6, bottom: 4, backgroundColor: 'rgba(255,255,255,.8)', borderRadius: 6, paddingHorizontal: 5, paddingVertical: 1 }}><Text style={{ fontSize: 9.5, color: '#4a4458' }}>© OpenStreetMap · OpenFreeMap</Text></View>;
}

/** The brand pin: violet disc with a white ring and a short stem; the stem's tip is the anchor. */
function VioletPin({ violet }: { violet: string }) {
  return (
    <View style={{ alignItems: 'center' }}>
      <View style={{ width: 40, height: 40, borderRadius: 20, backgroundColor: violet, borderWidth: 3, borderColor: '#fff', alignItems: 'center', justifyContent: 'center', boxShadow: '0 6px 14px -4px rgba(29,23,48,.45)' } as object}>
        <Icon name="pin" size={20} color="#fff" />
      </View>
      <View style={{ width: 3, height: 10, borderRadius: 2, backgroundColor: violet }} />
    </View>
  );
}

/** Photo pin for the search map: 44px photo circle with a ring, white 2px border and a short stem. */
function SalonPin({ image }: { image: string }) {
  return (
    <View style={{ alignItems: 'center' }}>
      <View style={{ width: 44, height: 44, borderRadius: 22, padding: 3, backgroundColor: ringColors[0] }}>
        <View style={{ flex: 1, borderRadius: 22, borderWidth: 2, borderColor: '#fff', overflow: 'hidden', backgroundColor: ringColors[1] }}>
          <Image source={{ uri: thumb(image, 44)! }} style={{ width: '100%', height: '100%' }} contentFit="cover" />
        </View>
      </View>
      <View style={{ width: 3, height: 10, borderRadius: 2, backgroundColor: '#1d1730' }} />
    </View>
  );
}

/** `interactive` false = a still preview (salon page): no pan or zoom, so it never fights the scroll view. `zoom` ~15 is a neighbourhood. */
export function MapPanel({ markers = [], center, onMarkerPress, style, interactive = true, zoom }: { markers?: MapMarker[]; center: { latitude: number; longitude: number }; onMarkerPress?: (id: string) => void; style?: StyleProp<ViewStyle>; interactive?: boolean; zoom?: number }) {
  const { t } = useTheme();
  // Frozen per mounted map: a fresh style object would restyle an open map.
  const STYLE = useState(() => mapStyle() as unknown as StyleSpecification)[0];
  const lngLat: [number, number] = [center.longitude, center.latitude];
  const z = zoom ?? 12.5;
  return (
    <View style={[{ borderRadius: 20, overflow: 'hidden', backgroundColor: MAP_BG }, style]} pointerEvents={interactive ? 'auto' : 'none'}>
      <MapLibre style={{ flex: 1, backgroundColor: MAP_BG }} mapStyle={STYLE} androidView="texture" attribution={false} logo={false} compass={false}
        dragPan={interactive} touchZoom={interactive} doubleTapZoom={interactive} doubleTapHoldZoom={interactive} touchRotate={false} touchPitch={false}>
        <Camera initialViewState={{ center: lngLat, zoom: z }} />
        {markers.map((m) => (
          <Marker key={m.id} lngLat={[m.longitude, m.latitude]} anchor="bottom" onPress={() => onMarkerPress?.(m.id)}>
            {m.image ? <SalonPin image={m.image} /> : <VioletPin violet={t.violet} />}
          </Marker>
        ))}
      </MapLibre>
      <OsmCredit />
    </View>
  );
}
