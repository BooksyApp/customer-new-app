import React from 'react';
import { Pressable, Text, View, ViewStyle, StyleProp, StyleSheet } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { Image } from 'expo-image';
import * as Haptics from 'expo-haptics';
import { useTheme } from '@/theme/ThemeContext';
import { aura, ctaShadow, font, ringColors } from '@/theme/tokens';
import { PhotoFallback } from './PhotoFallback';
import { thumb } from '@/lib/api';

/** Artifact .btn: height 52, radius 999, weight 700, 16px. hot = violet + cta shadow. */
export function Button({ label, onPress, kind = 'hot', size = 'lg', style, disabled }: { label: string; onPress?: () => void; kind?: 'hot' | 'ink' | 'white' | 'outline' | 'soft'; size?: 'lg' | 'md' | 'sm'; style?: StyleProp<ViewStyle>; disabled?: boolean }) {
  const { t } = useTheme();
  const h = size === 'lg' ? 52 : size === 'md' ? 44 : 38;
  const fs = size === 'lg' ? 16 : size === 'md' ? 15 : 14;
  const px = size === 'lg' ? 22 : size === 'md' ? 18 : 15;
  const bg = { hot: t.violet, ink: t.ink, white: '#fff', outline: t.surface, soft: t.vsoft }[kind];
  const fg = { hot: '#fff', ink: t.canvas, white: '#1d1730', outline: t.ink, soft: t.vtext }[kind];
  return (
    <Pressable disabled={disabled} onPress={() => { Haptics.selectionAsync().catch(() => {}); onPress?.(); }} accessibilityRole="button" accessibilityLabel={label}
      style={({ pressed }) => [{ height: h, paddingHorizontal: px, borderRadius: 999, alignItems: 'center', justifyContent: 'center', backgroundColor: bg, opacity: disabled ? 0.5 : pressed ? 0.88 : 1 },
        kind === 'hot' && ctaShadow, kind === 'outline' && { borderWidth: 1, borderColor: t.line }, style]}>
      <Text style={{ fontFamily: font.b, fontSize: fs, color: fg }}>{label}</Text>
    </Pressable>
  );
}

/** Artifact .ring: padding 3, conic ring (approximated by linear gradient), 3px white border inner. */
export function Ring({ size = 62, uri, name, seen, children }: { size?: number; uri?: string | null; name?: string; seen?: boolean; children?: React.ReactNode }) {
  const { t } = useTheme();
  const o = size + 6;
  return (
    <LinearGradient colors={seen ? ['#e3dace', '#e3dace'] : [...ringColors]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={{ width: o, height: o, borderRadius: o / 2, padding: 3 }}>
      <View style={{ width: size, height: size, borderRadius: size / 2, borderWidth: 3, borderColor: '#fff', overflow: 'hidden', backgroundColor: t.fill, alignItems: 'center', justifyContent: 'center' }}>
        {children ?? (uri ? <Image source={{ uri: thumb(uri, size)! }} style={StyleSheet.absoluteFill} contentFit="cover" /> : <PhotoFallback name={name ?? ''} compact />)}
      </View>
    </LinearGradient>
  );
}
export const AuraBg = ({ style }: { style?: StyleProp<ViewStyle> }) => <LinearGradient colors={[...aura]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={style} />;

/** CSS-style object-position ("40% 50%") to expo-image's object form; invalid values fall back to centre. */
const toContentPosition = (pos: string) => {
  const [x, y] = pos.split(' ');
  return x && y ? { left: x, top: y } : 'center';
};

/** Photo with the name-seeded fallback when missing or broken. */
export function Photo({ uri, name, category, w = 300, style, pos }: { uri?: string | null; name: string; category?: string | null; w?: number; style?: StyleProp<ViewStyle>; pos?: string }) {
  const [bad, setBad] = React.useState(false);
  const { t } = useTheme();
  return (
    <View style={[{ overflow: 'hidden', backgroundColor: t.fill }, style]}>
      {!uri || bad ? <PhotoFallback name={name} category={category} /> : <Image source={{ uri: thumb(uri, w)! }} onError={() => setBad(true)} style={StyleSheet.absoluteFill} contentFit="cover" contentPosition={pos ? toContentPosition(pos) : 'center'} transition={150} />}
    </View>
  );
}

/** Same-size shimmer block; never swaps layout. */
export function Skeleton({ w, h, r = 12, style }: { w: number | string; h: number; r?: number; style?: StyleProp<ViewStyle> }) {
  const { t } = useTheme();
  return <View style={[{ width: w as any, height: h, borderRadius: r, backgroundColor: t.fill2 }, style]} />;
}
