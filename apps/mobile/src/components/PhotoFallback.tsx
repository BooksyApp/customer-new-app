import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { Icon } from './Icon';

const PAIRS: [string, string][] = [['#d8ccff', '#ffc2cf'], ['#ffc2cf', '#ffd9a1'], ['#cfe6ff', '#d8ccff'], ['#ffd9a1', '#ffc2cf'], ['#d8ccff', '#cfe9d6']];
function hash(s: string) { let h = 0; for (const ch of s) h = (h * 31 + ch.codePointAt(0)!) >>> 0; return h; }

/** Name-seeded gradient + big translucent initial + glass chip with category icon (port of SalonPhoto.PhotoFallback). */
export function PhotoFallback({ name, category, compact }: { name: string; category?: string | null; compact?: boolean }) {
  const h = hash(name || 'b');
  const [a, b] = PAIRS[h % PAIRS.length];
  const initial = Array.from((name || 'b').trim())[0]?.toUpperCase() ?? 'b';
  return (
    <View style={StyleSheet.absoluteFill} accessibilityLabel={name}>
      <LinearGradient colors={[a, b]} start={{ x: (h % 50) / 100, y: 0 }} end={{ x: 1, y: 1 }} style={StyleSheet.absoluteFill} />
      <View style={[StyleSheet.absoluteFill, { alignItems: 'center', justifyContent: 'center' }]}>
        <Text style={{ fontFamily: 'PlusJakartaSans_800ExtraBold', fontSize: compact ? 22 : 96, color: 'rgba(255,255,255,.55)' }}>{initial}</Text>
      </View>
      {!compact && (
        <View style={{ position: 'absolute', left: 10, bottom: 10, flexDirection: 'row', gap: 6, alignItems: 'center', paddingHorizontal: 10, paddingVertical: 6, borderRadius: 999, backgroundColor: 'rgba(255,255,255,.55)' }}>
          <Icon name={category && /hair|saç|barber/i.test(category) ? 'user' : 'spark'} size={14} color="#1d1730" />
        </View>
      )}
    </View>
  );
}
