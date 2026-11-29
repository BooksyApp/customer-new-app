import React, { useCallback, useEffect, useRef, useState } from 'react';
import { AppState, StyleSheet, View, useWindowDimensions } from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import Animated, { type SharedValue, Easing, cancelAnimation, interpolate, runOnJS, useAnimatedStyle, useSharedValue, withDelay, withSpring, withTiming } from 'react-native-reanimated';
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
import { api, cachedStories, StoryRing, StoryTag } from '@/lib/api';
import { getSession } from '@/lib/session';
import { moderate, useBlocks } from '@/lib/moderation';
import { font } from '@/theme/tokens';

const DURATION = 5000;
const tick = () => { Haptics.selectionAsync().catch(() => {}); };

function Bar({ index, current, p }: { index: number; current: number; p: SharedValue<number> }) {
  const st = useAnimatedStyle(() => ({ width: `${(index < current ? 1 : index === current ? p.value : 0) * 100}%` as any }));
  return <View style={s.track}><Animated.View style={[s.fill, st]} /></View>;
}

/** Where a picture of aspect `ar` lands when shown `contain` in a w x h box (the same rule the business app uses to place the tags). */
function fitRect(w: number, h: number, ar: number | null) {
  if (!ar || !(ar > 0)) return { x: 0, y: 0, w, h };
  const pw = Math.min(w, h * ar);
  return { x: (w - pw) / 2, y: (h - pw / ar) / 2, w: pw, h: pw / ar };
}

/** Tag pills over the photo. x, y are 0..1 of the photo rectangle; clamped so a pill is always fully visible and clear of the header and footer. */
function Tags({ tags, w, h, ar, top, bottom, onSvc }: { tags: StoryTag[]; w: number; h: number; ar: number | null; top: number; bottom: number; onSvc: () => void }) {
  const o = useSharedValue(0);
  useEffect(() => { o.value = 0; o.value = withDelay(450, withTiming(1, { duration: 320 })); }, [tags, o]);
  const st = useAnimatedStyle(() => ({ opacity: o.value }));
  if (!tags.length || !w || !h) return null;
  const r = fitRect(w, h, ar);
  const tp = Math.max(8, top - r.y); const bt = Math.max(8, bottom - (h - r.y - r.h));
  const maxTop = Math.max(tp, r.h - bt - 32);
  return (
    <Animated.View pointerEvents="box-none" style={[{ position: 'absolute', left: r.x, top: r.y, width: r.w, height: r.h }, st]}>
      {tags.map((g, i) => {
        const pos = { position: 'absolute' as const, left: Math.max(8, Math.min(g.x * r.w, r.w * 0.5)), top: Math.max(tp, Math.min(g.y * r.h, maxTop)), maxWidth: r.w * 0.5 - 8 };
        const body = (<>
          {g.k === 'svc' ? <Icon name="tag" size={14} color="#5b3fd6" /> : null}
          <Text numberOfLines={1} style={s.pillTxt}>{g.t}</Text>
        </>);
        return g.k === 'svc'
          ? <Pressable key={`${g.k}${i}`} noScale onPress={onSvc} accessibilityRole="button" accessibilityLabel={g.t} style={[pos, s.pill]}>{body}</Pressable>
          : <View key={`${g.k}${i}`} pointerEvents="none" style={[pos, s.pill]}>{body}</View>;
      })}
    </Animated.View>
  );
}

/** Full-screen story viewer: fixed time per item, segmented bar, tap L/R, hold to pause, swipe down to close, auto-advance salon to salon. */
export default function Story() {
  const { salonId } = useLocalSearchParams<{ salonId?: string }>();
  const { t: tr } = useI18n(); const ins = useSafeAreaInsets(); const { width, height } = useWindowDimensions();
  const [rings, setRings] = useState<StoryRing[]>(() => cachedStories().filter((x) => x.items.length));
  const [pos, setPos] = useState(() => ({ ri: Math.max(0, cachedStories().filter((x) => x.items.length).findIndex((x) => x.salonId === salonId)), ii: 0 }));
  const { ri, ii } = pos;
  const [paused, setPaused] = useState(false);
  const [bg, setBg] = useState(AppState.currentState !== 'active');
  const [loaded, setLoaded] = useState(false);
  const [ar, setAr] = useState<number | null>(null);
  const p = useSharedValue(0); const ty = useSharedValue(0);

  // Opened from a ring: the rail already fetched the list (same order); only fetch when opened cold.
  useEffect(() => {
    if (rings.length) return;
    api.stories(getSession()?.token).then((r) => {
      const rs = r.filter((x) => x.items.length); setRings(rs);
      const at = rs.findIndex((x) => x.salonId === salonId);
      setPos({ ri: at >= 0 ? at : 0, ii: 0 });
      if (!rs.length) closeNow();
    });
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { const sub = AppState.addEventListener('change', (st) => setBg(st !== 'active')); return () => sub.remove(); }, []);

  // Guideline 1.2: a salon blocked from this viewer's menu leaves the rail at once; the next salon plays, or the viewer closes.
  const blocks = useBlocks();
  useEffect(() => {
    if (!blocks.salons.size) return;
    setRings((rs) => {
      const keep = rs.filter((x) => !blocks.salons.has(x.salonId));
      if (keep.length === rs.length) return rs;
      if (!keep.length) { setTimeout(() => closeNow(), 0); return rs; }
      const cur = rs[ri]?.salonId; const at = keep.findIndex((x) => x.salonId === cur);
      setLoaded(false); setPos({ ri: at >= 0 ? at : Math.min(ri, keep.length - 1), ii: at >= 0 ? ii : 0 });
      return keep;
    });
  }, [blocks]); // eslint-disable-line react-hooks/exhaustive-deps

  const ring = rings[ri]; const item = ring?.items[ii];
  const go = useCallback((nri: number, nii: number) => { setLoaded(false); setAr(null); setPos({ ri: nri, ii: nii }); }, []);
  // Idempotent: back runs once, never after unmount; `then` (salon / book) opens only after the modal is gone.
  const closed = useRef(false);
  const alive = useRef(true);
  useEffect(() => () => { alive.current = false; cancelAnimation(p); cancelAnimation(ty); }, [p, ty]);
  const close = useCallback((then?: () => void) => {
    if (closed.current) return;
    closed.current = true;
    cancelAnimation(p);
    if (router.canGoBack()) router.back(); else router.replace('/(tabs)' as any);
    if (then) setTimeout(then, 320);
  }, [p]);
  const closeNow = useCallback(() => close(), [close]);
  const next = useCallback(() => {
    if (!ring || closed.current || !alive.current) return;
    if (ii < ring.items.length - 1) go(ri, ii + 1);
    else if (ri < rings.length - 1) go(ri + 1, 0);
    else close();
  }, [ring, ii, ri, rings.length, close, go]);
  const prev = useCallback(() => {
    if (ii > 0) go(ri, ii - 1); else if (ri > 0) go(ri - 1, 0); else p.value = 0;
  }, [ii, ri, p, go]);

  // Progress: one linear timing per item, started only once the photo is on screen; pause / background / loading cancel it and resume with the remaining time.
  const running = !!item && loaded && !paused && !bg;
  useEffect(() => { p.value = 0; }, [item?.id, p]);
  useEffect(() => {
    if (!running) { cancelAnimation(p); return; }
    p.value = withTiming(1, { duration: Math.max(60, (1 - p.value) * DURATION), easing: Easing.linear }, (done) => { if (done) runOnJS(next)(); });
    return () => cancelAnimation(p);
  }, [running, item?.id, next, p]);
  useEffect(() => { const tok = getSession()?.token; if (item && tok) api.storySeen(tok, item.id); }, [item?.id]);

  const setPause = useCallback((v: boolean) => setPaused(v), []);
  const tap = Gesture.Tap().maxDuration(220).onEnd((e, ok) => { if (!ok) return; runOnJS(tick)(); runOnJS(e.x < width * 0.5 ? prev : next)(); });
  const hold = Gesture.LongPress().minDuration(180).onStart(() => runOnJS(setPause)(true)).onFinalize(() => runOnJS(setPause)(false));
  const pan = Gesture.Pan().activeOffsetY(12).failOffsetX([-30, 30])
    .onStart(() => runOnJS(setPause)(true))
    .onUpdate((e) => { ty.value = Math.max(0, e.translationY); })
    .onEnd((e) => {
      if (e.translationY > 120 || e.velocityY > 900) { ty.value = withTiming(height, { duration: 180 }, (fin) => { if (fin) runOnJS(closeNow)(); }); }
      else { ty.value = withSpring(0, { damping: 18, stiffness: 220 }); runOnJS(setPause)(false); }
    });
  const g = Gesture.Race(pan, Gesture.Exclusive(hold, tap));
  const wrap = useAnimatedStyle(() => {
    const k = interpolate(ty.value, [0, height * 0.6], [1, 0.82], 'clamp');
    return { transform: [{ translateY: ty.value }, { scale: k }], borderRadius: interpolate(ty.value, [0, 80], [0, 28], 'clamp'), opacity: interpolate(ty.value, [0, height * 0.5], [1, 0.4], 'clamp') };
  });
  const back = useAnimatedStyle(() => ({ opacity: interpolate(ty.value, [0, height * 0.5], [1, 0], 'clamp') }));
  const openSalon = () => { if (ring) { const id = ring.salonId; close(() => router.push({ pathname: '/salon/[id]', params: { id } } as any)); } };

  return (
    <View style={s.root}>
      <Animated.View style={[StyleSheet.absoluteFill, { backgroundColor: '#000' }, back]} />
      <GestureDetector gesture={g}>
        <Animated.View style={[s.stage, wrap]}>
          {item && <Image key={item.id} source={{ uri: item.url }} style={StyleSheet.absoluteFill} contentFit="contain" transition={160} cachePolicy="memory-disk"
            onLoad={(e) => { const w = e.source?.width; const h = e.source?.height; if (w > 0 && h > 0) setAr(w / h); setLoaded(true); }} onError={() => setLoaded(true)} />}
          <LinearGradient pointerEvents="none" colors={['rgba(0,0,0,.55)', 'rgba(0,0,0,0)']} style={[s.fillTop]} />
          <LinearGradient pointerEvents="none" colors={['rgba(15,8,30,0)', 'rgba(15,8,30,.86)']} style={s.fillBot} />
          <View style={[s.bars, { top: ins.top + 8 }]} pointerEvents="none">
            {ring?.items.map((_, i) => <Bar key={i} index={i} current={ii} p={p} />)}
          </View>
          <View style={[s.head, { top: ins.top + 22 }]} pointerEvents="box-none">
            <View style={s.av}>{ring?.coverUrl ? <Image source={{ uri: ring.coverUrl }} style={StyleSheet.absoluteFill} contentFit="cover" /> : <PhotoFallback name={ring?.name ?? ''} compact />}</View>
            <Text numberOfLines={1} style={s.name}>{ring?.name}</Text>
            <Pressable onPress={() => { if (!ring || !item) return; setPaused(true); moderate({ type: 'STORY', id: item.id, salonId: ring.salonId, salonName: ring.name, onClose: () => setPaused(false) }); }}
              accessibilityRole="button" accessibilityLabel={tr('mdReport')} style={s.x}><Icon name="dots" size={24} color="#fff" /></Pressable>
            <Pressable onPress={closeNow} accessibilityLabel={tr('closeLbl')} style={s.x}><Icon name="x" size={24} color="#fff" /></Pressable>
          </View>
          <View style={[s.foot, { bottom: ins.bottom + 20 }]} pointerEvents="box-none">
            {!!item?.caption && <Text style={s.cap}>{item.caption}</Text>}
            <Button label={tr('bookIt')} onPress={() => { if (ring) { const salonId = ring.salonId; close(() => router.push({ pathname: '/book/[salonId]', params: { salonId } } as any)); } }} />
          </View>
        </Animated.View>
      </GestureDetector>
      {/* Tags sit outside the gesture detector so tapping a pill never counts as next / previous; they follow the swipe-down transform. */}
      <Animated.View pointerEvents="box-none" style={[StyleSheet.absoluteFill, wrap]}>
        {item ? <Tags key={item.id} tags={loaded ? item.tags : []} w={width} h={height} ar={ar} top={ins.top + 84} bottom={ins.bottom + 150} onSvc={openSalon} /> : null}
      </Animated.View>
    </View>
  );
}

const s = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#000' },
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
  pill: { flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: 'rgba(255,255,255,.96)', borderRadius: 16, height: 32, paddingHorizontal: 12 },
  pillTxt: { flexShrink: 1, fontFamily: font.b, fontSize: 13.5, color: '#1d1730' },
  cap: { fontFamily: font.s, fontSize: 15, lineHeight: 21, color: '#fff' },
});
