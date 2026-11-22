import React from 'react';
import { Text, View } from 'react-native';
import { useLocalSearchParams } from 'expo-router';
import { useTheme } from '@/theme/ThemeContext';
import { font } from '@/theme/tokens';

export default function SalonPage() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { t } = useTheme();
  return <View style={{ flex: 1, backgroundColor: t.canvas, padding: 24, paddingTop: 80 }}><Text style={{ fontFamily: font.x, fontSize: 24, color: t.ink }}>{id}</Text></View>;
}
