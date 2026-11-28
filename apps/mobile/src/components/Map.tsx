import React from 'react';
import { StyleProp, View, ViewStyle } from 'react-native';
import { useTheme } from '@/theme/ThemeContext';

export type MapMarker = { id: string; latitude: number; longitude: number; title: string; image?: string | null };

/** Web fallback: MapLibre Native does not run on web, so this is a styled panel (see Map.native.tsx). */
export function MapPanel({ style }: { markers?: MapMarker[]; center: { latitude: number; longitude: number }; onMarkerPress?: (id: string) => void; style?: StyleProp<ViewStyle>; interactive?: boolean; zoom?: number }) {
  const { t } = useTheme();
  return <View style={[{ borderRadius: 20, overflow: 'hidden', backgroundColor: t.fill, borderWidth: 1, borderColor: t.line }, style]} />;
}
