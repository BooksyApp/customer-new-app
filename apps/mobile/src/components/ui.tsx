import React from 'react';
import Animated, { Easing, useAnimatedStyle, useSharedValue, withRepeat, withTiming } from 'react-native-reanimated';
import { View, ViewStyle, StyleProp, StyleSheet } from 'react-native';
import { Pressable } from '@/components/Pressable';
import { Text } from '@/components/Text';
import { LinearGradient } from 'expo-linear-gradient';
import { Image } from 'expo-image';
import * as Haptics from 'expo-haptics';
import { useTheme } from '@/theme/ThemeContext';
import Svg, { Path } from 'react-native-svg';
import { aura, ctaShadow, font, mesh, ringColors } from '@/theme/tokens';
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

const hex = (h: string) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
const mix = (a: string, b: string, k: number) => { const A = hex(a), B = hex(b); return `rgb(${A.map((v, i) => Math.round(v + (B[i] - v) * k)).join(',')})`; };
const conicAt = (f: number) => { const n = ringColors.length - 1; const x = f * n; const i = Math.min(n - 1, Math.floor(x)); return mix(ringColors[i], ringColors[i + 1], x - i); };
/** Real conic gradient (CSS conic-gradient(from 210deg, ...)) drawn as 72 SVG wedges; RN has no conic. */
export const ConicDisc = React.memo(function ConicDisc({ size }: { size: number }) {
  const r = size / 2; const N = 72; const from = (210 * Math.PI) / 180;
  const wedges = [];
  for (let i = 0; i < N; i++) {
    const a0 = from + (i / N) * 2 * Math.PI - 0.012, a1 = from + ((i + 1) / N) * 2 * Math.PI + 0.012;
    const p = (a: number) => `${r + r * Math.sin(a)},${r - r * Math.cos(a)}`;
    wedges.push(<Path key={i} d={`M${r},${r} L${p(a0)} A${r},${r} 0 0 1 ${p(a1)} Z`} fill={conicAt((i + 0.5) / N)} />);
  }
  return <Svg width={size} height={size} style={StyleSheet.absoluteFill}>{wedges}</Svg>;
});

/** Artifact .ring: padding 3, conic --ring, inner 3px white border; seen = flat #e3dace; flat = solid violet (story.me). */
export const Ring = React.memo(function Ring({ size = 62, uri, name, seen, flat, children }: { size?: number; uri?: string | null; name?: string; seen?: boolean; flat?: boolean; children?: React.ReactNode }) {
  const { t } = useTheme();
  const o = size + 6;
  return (
    <View style={{ width: o, height: o, borderRadius: o / 2, padding: 3, overflow: 'hidden', backgroundColor: seen ? '#e3dace' : flat ? t.violet : undefined }}>
      {!seen && !flat && <ConicDisc size={o} />}
      <View style={{ width: size, height: size, borderRadius: size / 2, borderWidth: 3, borderColor: t.dark ? t.canvas : '#fff', overflow: 'hidden', backgroundColor: t.fill, alignItems: 'center', justifyContent: 'center' }}>
        {children ?? (uri ? <Image source={{ uri: thumb(uri, size)! }} style={StyleSheet.absoluteFill} contentFit="cover" cachePolicy="memory-disk" transition={180} recyclingKey={uri ?? undefined} /> : <PhotoFallback name={name ?? ''} compact />)}
      </View>
    </View>
  );
});
/** Page mesh (--mesh) as layered radial gradients, fades into the canvas. */
export const MeshBg = ({ height = 320 }: { height?: number }) => (
  <View pointerEvents="none" style={{ position: 'absolute', top: 0, left: 0, right: 0, height, experimental_backgroundImage: mesh } as any} />
);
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
      {!uri || bad ? <PhotoFallback name={name} category={category} /> : <Image source={{ uri: thumb(uri, w)! }} onError={() => setBad(true)} style={StyleSheet.absoluteFill} contentFit="cover" contentPosition={pos ? toContentPosition(pos) : 'center'} transition={220} cachePolicy="memory-disk" recyclingKey={uri} placeholderContentFit="cover" />}
    </View>
  );
}

/** Same-size shimmer block; never swaps layout. */
export function Skeleton({ w, h, r = 12, style }: { w: number | string; h: number; r?: number; style?: StyleProp<ViewStyle> }) {
  const { t } = useTheme();
  const k = useSharedValue(0);
  React.useEffect(() => { k.value = withRepeat(withTiming(1, { duration: 900, easing: Easing.inOut(Easing.ease) }), -1, true); }, [k]);
  const a = useAnimatedStyle(() => ({ opacity: 0.55 + 0.45 * k.value }));
  return <Animated.View style={[{ width: w as any, height: h, borderRadius: r, backgroundColor: t.fill2 }, style, a]} />;
}
