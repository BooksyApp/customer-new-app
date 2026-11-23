import React, { useCallback, useEffect, useRef, useState } from 'react';
import { StyleSheet, View, useWindowDimensions } from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import Animated, { type SharedValue, Easing, cancelAnimation, interpolate, runOnJS, useAnimatedStyle, useSharedValue, withSpring, withTiming } from 'react-native-reanimated';
import { router, useLocalSearchParams } from 'expo-router';
import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import * as Haptics from 'expo-haptics';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Pressable } from '@/components/Pressable';
import { Text } from '@/components/Text';
import { Icon } from '@/components/Icon';
import { Button } from '@/components/ui';
import { PhotoFallback } from '@/components/PhotoFallback';
import { useI18n } from '@/i18n';
import { api, StoryRing } from '@/lib/api';
import { getSession } from '@/lib/session';
import { font } from '@/theme/tokens';

const DURATION = 5500;
const tick = () => { Haptics.selectionAsync().catch(() => {}); };

function Bar({ index, current, p }: { index: number; current: number; p: SharedValue<number> }) {
  const st = useAnimatedStyle(() => ({ width: `${(index < current ? 1 : index === current ? p.value : 0) * 100}%` as any }));
  return <View style={s.track}><Animated.View style={[s.fill, st]} /></View>;
}

/** Full-screen story viewer: tap L/R, hold to pause, swipe down to close, auto-advance salon to salon. */
export default function Story() {
  const { salonId } = useLocalSearchParams<{ salonId?: string }>();
  const { t: tr } = useI18n(); const ins = useSafeAreaInsets(); const { height } = useWindowDimensions();
  const [rings, setRings] = useState<StoryRing[]>([]);
  const [ri, setRi] = useState(0); const [ii, setIi] = useState(0);
  const [paused, setPaused] = useState(false);
  const p = useSharedValue(0); const ty = useSharedValue(0); const fade = useSharedValue(1);
  const ready = useRef(false);

  useEffect(() => {
    api.stories(getSession()?.token).then((r) => {
      const rs = r.filter((x) => x.items.length); setRings(rs);
      const at = rs.findIndex((x) => x.salonId === salonId); setRi(at >= 0 ? at : 0); ready.current = true;
      if (!rs.length) router.back();
    });
  }, [salonId]);

  const ring = rings[ri]; const item = ring?.items[ii];
  const close = useCallback(() => { router.back(); }, []);
  const next = useCallback(() => {
    if (!ring) return;
    if (ii < ring.items.length - 1) setIi(ii + 1);
    else if (ri < rings.length - 1) { setRi(ri + 1); setIi(0); }
    else close();
  }, [ring, ii, ri, rings.length, close]);
  const prev = useCallback(() => {
    if (ii > 0) setIi(ii - 1); else if (ri > 0) { setRi(ri - 1); setIi(0); } else { p.value = 0; }
  }, [ii, ri, p]);

  // Progress: one smooth linear timing per item; pausing cancels and resumes with the remaining time.
  useEffect(() => {
    if (!item) return;
    if (paused) { cancelAnimation(p); return; }
    p.value = withTiming(1, { duration: Math.max(60, (1 - p.value) * DURATION), easing: Easing.linear }, (done) => { if (done) runOnJS(next)(); });
    return () => cancelAnimation(p);
  }, [item?.id, paused, next, p]);
  useEffect(() => { p.value = 0; }, [item?.id, p]);
  useEffect(() => { const tok = getSession()?.token; if (item && tok) api.storySeen(tok, item.id); }, [item?.id]);

  const { width } = useWindowDimensions();
  const setPause = useCallback((v: boolean) => setPaused(v), []);
  const tap = Gesture.Tap().maxDuration(220).onEnd((e, ok) => { if (!ok) return; runOnJS(tick)(); runOnJS(e.x < width * 0.33 ? prev : next)(); });
  const hold = Gesture.LongPress().minDuration(180).onStart(() => runOnJS(setPause)(true)).onFinalize(() => runOnJS(setPause)(false));
  const pan = Gesture.Pan().activeOffsetY(12).failOffsetX([-30, 30])
    .onStart(() => runOnJS(setPause)(true))
    .onUpdate((e) => { ty.value = Math.max(0, e.translationY); })
    .onEnd((e) => {
      if (e.translationY > 120 || e.velocityY > 900) { ty.value = withTiming(height, { duration: 180 }, () => runOnJS(close)()); }
      else { ty.value = withSpring(0, { damping: 18, stiffness: 220 }); runOnJS(setPause)(false); }
    });
  const g = Gesture.Race(pan, Gesture.Exclusive(hold, tap));
  const wrap = useAnimatedStyle(() => {
    const k = interpolate(ty.value, [0, height * 0.6], [1, 0.82], 'clamp');
    return { transform: [{ translateY: ty.value }, { scale: k }], borderRadius: interpolate(ty.value, [0, 80], [0, 28], 'clamp'), opacity: interpolate(ty.value, [0, height * 0.5], [1, 0.4], 'clamp') };
  });
  const back = useAnimatedStyle(() => ({ opacity: interpolate(ty.value, [0, height * 0.5], [1, 0], 'clamp') }));

  return (
    <View style={s.root}>
      <Animated.View style={[StyleSheet.absoluteFill, { backgroundColor: '#000' }, back]} />
      <GestureDetector gesture={g}>
        <Animated.View style={[s.stage, wrap]}>
          {item && <Image key={item.id} source={{ uri: item.url }} style={StyleSheet.absoluteFill} contentFit="cover" transition={160} cachePolicy="memory-disk" />}
          <LinearGradient pointerEvents="none" colors={['rgba(0,0,0,.55)', 'rgba(0,0,0,0)']} style={[s.fillTop]} />
          <LinearGradient pointerEvents="none" colors={['rgba(15,8,30,0)', 'rgba(15,8,30,.86)']} style={s.fillBot} />
          <View style={[s.bars, { top: ins.top + 8 }]} pointerEvents="none">
            {ring?.items.map((_, i) => <Bar key={i} index={i} current={ii} p={p} />)}
          </View>
          <View style={[s.head, { top: ins.top + 22 }]} pointerEvents="box-none">
            <View style={s.av}>{ring?.coverUrl ? <Image source={{ uri: ring.coverUrl }} style={StyleSheet.absoluteFill} contentFit="cover" /> : <PhotoFallback name={ring?.name ?? ''} compact />}</View>
            <Text numberOfLines={1} style={s.name}>{ring?.name}</Text>
            <Pressable onPress={close} accessibilityLabel={tr('closeLbl')} style={s.x}><Icon name="x" size={24} color="#fff" /></Pressable>
          </View>
          <View style={[s.foot, { bottom: ins.bottom + 20 }]} pointerEvents="box-none">
            {!!item?.caption && <Text style={s.cap}>{item.caption}</Text>}
            <Button label={tr('bookIt')} onPress={() => { if (ring) router.replace({ pathname: '/book/[salonId]', params: { salonId: ring.salonId } } as any); }} />
          </View>
        </Animated.View>
      </GestureDetector>
    </View>
  );
}

const s = StyleSheet.create({
  root: { flex: 1, backgroundColor: 'transparent' },
  stage: { flex: 1, overflow: 'hidden', backgroundColor: '#111' },
  fillTop: { position: 'absolute', top: 0, left: 0, right: 0, height: 180 },
  fillBot: { position: 'absolute', bottom: 0, left: 0, right: 0, height: 320 },
  bars: { position: 'absolute', left: 10, right: 10, flexDirection: 'row', gap: 4 },
  track: { flex: 1, height: 3, borderRadius: 2, backgroundColor: 'rgba(255,255,255,.35)', overflow: 'hidden' },
  fill: { height: 3, backgroundColor: '#fff' },
  head: { position: 'absolute', left: 14, right: 8, flexDirection: 'row', alignItems: 'center', gap: 10 },
  av: { width: 34, height: 34, borderRadius: 17, overflow: 'hidden', borderWidth: 1.5, borderColor: '#fff', backgroundColor: '#333' },
  name: { flex: 1, fontFamily: font.b, fontSize: 14.5, color: '#fff' },
  x: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  foot: { position: 'absolute', left: 16, right: 16, gap: 14 },
  cap: { fontFamily: font.s, fontSize: 15, lineHeight: 21, color: '#fff' },
});
