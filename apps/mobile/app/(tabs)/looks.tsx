import React, { memo, useCallback, useEffect, useRef, useState } from 'react';
import { Share, StyleSheet, View, useWindowDimensions } from 'react-native';
import { FlashList } from '@shopify/flash-list';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import Animated, { runOnJS, useAnimatedStyle, useSharedValue, withDelay, withSequence, withSpring, withTiming } from 'react-native-reanimated';
import { router, useFocusEffect } from 'expo-router';
import { LinearGradient } from 'expo-linear-gradient';
import * as Haptics from 'expo-haptics';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Pressable } from '@/components/Pressable';
import { Text } from '@/components/Text';
import { Icon } from '@/components/Icon';
import { Photo } from '@/components/ui';
import { PhotoFallback } from '@/components/PhotoFallback';
import { useI18n } from '@/i18n';
import { api, Look } from '@/lib/api';
import { getSession } from '@/lib/session';
import { font } from '@/theme/tokens';

const MODES = ['forYou', 'nearby', 'trend'] as const;
const SEGS = ['stSeg1', 'stSeg2', 'stSeg3'];
const shadow = { textShadowColor: 'rgba(0,0,0,.35)', textShadowRadius: 6, textShadowOffset: { width: 0, height: 1 } } as const;

type Rx = { liked: boolean; saved: boolean };
type RowProps = { look: Look; h: number; tabH: number; top: number; rx: Rx; onLike: (l: Look, on?: boolean) => void; onSave: (l: Look) => void; mode: number; setMode: (i: number) => void; tr: (k: string) => string };

/** Instagram-style double-tap heart: pops in with a spring at the tap point, floats up and fades. */
function Burst({ x, y, k }: { x: number; y: number; k: number }) {
  const sc = useSharedValue(0); const op = useSharedValue(0);
  useEffect(() => {
    if (!k) return;
    sc.value = 0.4; op.value = 1;
    sc.value = withSequence(withSpring(1.25, { damping: 9, stiffness: 260 }), withDelay(260, withTiming(1.5, { duration: 260 })));
    op.value = withDelay(420, withTiming(0, { duration: 260 }));
  }, [k, sc, op]);
  const st = useAnimatedStyle(() => ({ opacity: op.value, transform: [{ scale: sc.value }, { rotate: '-8deg' }] }));
  return <Animated.View pointerEvents="none" style={[{ position: 'absolute', left: x - 48, top: y - 48 }, st]}><Icon name="heart" size={96} color="#ff5c82" filled /></Animated.View>;
}

const Row = memo(function Row({ look, h, tabH, top, rx, onLike, onSave, mode, setMode, tr }: RowProps) {
  const [burst, setBurst] = useState({ x: 0, y: 0, k: 0 });
  const heart = useCallback((x: number, y: number) => { setBurst((b) => ({ x, y, k: b.k + 1 })); onLike(look, true); }, [look, onLike]);
  const dbl = Gesture.Tap().numberOfTaps(2).maxDelay(260).onEnd((e, ok) => { if (ok) runOnJS(heart)(e.x, e.y); });
  const pulse = useSharedValue(1);
  const pst = useAnimatedStyle(() => ({ transform: [{ scale: pulse.value }] }));
  const like = () => { pulse.value = withSequence(withSpring(1.3, { damping: 8, stiffness: 400 }), withSpring(1)); onLike(look); };
  const save = () => { pulse.value = 1; onSave(look); };
  const meta = [look.serviceName, look.staffName].filter(Boolean) as string[];
  const price = [look.serviceName ?? look.title, look.priceFrom != null ? `${look.priceFrom} ${look.currency ?? '₼'}-dan` : null].filter(Boolean).join(' · ');
  const want = () => router.push({ pathname: '/book/[salonId]', params: { salonId: look.salonId, look: look.id, lookTitle: look.title ?? look.serviceName ?? '', lookPhoto: look.photoUrl } } as any);
  const salon = () => router.push({ pathname: '/salon/[id]', params: { id: look.salonId } } as any);
  return (
    <View style={{ height: h, backgroundColor: '#000' }}>
      <GestureDetector gesture={dbl}>
        <View style={StyleSheet.absoluteFill}>
          <Photo uri={look.photoUrl} name={look.salonName} w={800} pos="45% 30%" style={StyleSheet.absoluteFill} />
          <LinearGradient pointerEvents="none" colors={['rgba(0,0,0,.55)', 'rgba(0,0,0,0)']} style={{ position: 'absolute', top: 0, left: 0, right: 0, height: 180 }} />
          <LinearGradient pointerEvents="none" colors={['rgba(15,8,30,0)', 'rgba(15,8,30,.78)', 'rgba(15,8,30,.94)']} locations={[0, 0.45, 1]} style={{ position: 'absolute', bottom: 0, left: 0, right: 0, height: 470 }} />
          <Burst {...burst} />
        </View>
      </GestureDetector>

      <View style={{ position: 'absolute', top, left: 0, right: 0, flexDirection: 'row', justifyContent: 'center', gap: 22 }} pointerEvents="box-none">
        {SEGS.map((k, i) => (
          <Pressable key={k} noScale onPress={() => setMode(i)} accessibilityRole="tab" accessibilityState={{ selected: mode === i }}>
            <Text style={[{ fontFamily: font.s, fontSize: 15.5, color: mode === i ? '#fff' : 'rgba(255,255,255,.72)' }, shadow]}>{tr(k)}</Text>
            {mode === i && <View style={{ position: 'absolute', left: '20%', right: '20%', bottom: -7, height: 3, borderRadius: 2, backgroundColor: '#fff' }} />}
          </Pressable>
        ))}
      </View>
      <Pressable onPress={() => router.navigate('/search')} accessibilityLabel={tr('search')} style={{ position: 'absolute', top: top - 4, right: 12, width: 40, height: 40, alignItems: 'center', justifyContent: 'center' }}><Icon name="search" size={24} color="#fff" /></Pressable>

      <View style={{ position: 'absolute', right: 12, bottom: tabH + 214, alignItems: 'center', gap: 18 }}>
        <Pressable onPress={salon} accessibilityLabel={look.salonName} style={{ width: 46, height: 46 }}>
          <View style={{ width: 46, height: 46, borderRadius: 23, borderWidth: 2, borderColor: '#fff', overflow: 'hidden' }}><PhotoFallback name={look.salonName} compact /></View>
          <View style={{ position: 'absolute', bottom: -8, left: 13, width: 20, height: 20, borderRadius: 10, backgroundColor: '#e83e63', alignItems: 'center', justifyContent: 'center' }}><Icon name="plus" size={13} color="#fff" /></View>
        </Pressable>
        <Pressable onPress={like} noScale accessibilityLabel="Like" accessibilityState={{ selected: rx.liked }} style={{ alignItems: 'center', marginTop: 6 }}>
          <Animated.View style={pst}><Icon name="heart" size={30} color={rx.liked ? '#ff5c82' : '#fff'} filled={rx.liked} /></Animated.View>
        </Pressable>
        <Pressable onPress={save} accessibilityLabel={tr('saveLbl')} accessibilityState={{ selected: rx.saved }} style={{ alignItems: 'center' }}>
          <Icon name="bookmark" size={30} color="#fff" filled={rx.saved} /><Text style={[{ fontFamily: font.s, fontSize: 11.5, color: '#fff', marginTop: 2 }, shadow]}>{tr('saveLbl')}</Text>
        </Pressable>
        <Pressable onPress={() => Share.share({ message: `${look.title ?? look.salonName} · ${look.salonName}` }).catch(() => {})} accessibilityLabel={tr('sendLbl')} style={{ alignItems: 'center' }}>
          <Icon name="send" size={30} color="#fff" /><Text style={[{ fontFamily: font.s, fontSize: 11.5, color: '#fff', marginTop: 2 }, shadow]}>{tr('sendLbl')}</Text>
        </Pressable>
      </View>

      <View style={{ position: 'absolute', left: 16, right: 76, bottom: tabH + 92 }}>
        {meta.length > 0 && <View style={{ flexDirection: 'row', gap: 6, marginBottom: 10 }}>{meta.map((m) => <View key={m} style={{ height: 24, paddingHorizontal: 10, borderRadius: 12, backgroundColor: 'rgba(255,255,255,.18)', justifyContent: 'center' }}><Text style={{ fontFamily: font.s, fontSize: 11.5, color: '#fff' }}>{m}</Text></View>)}</View>}
        <Text numberOfLines={2} style={{ fontFamily: font.x, fontSize: 28, letterSpacing: -0.85, lineHeight: 30, color: '#fff' }}>{look.title ?? look.serviceName}</Text>
        <Pressable onPress={salon} style={{ flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 10 }}>
          <View style={{ width: 26, height: 26, borderRadius: 13, borderWidth: 1.5, borderColor: '#fff', overflow: 'hidden' }}><PhotoFallback name={look.salonName} compact /></View>
          <Text numberOfLines={1} style={{ fontFamily: font.s, fontSize: 13.5, color: '#fff', flexShrink: 1 }}>{look.salonName}</Text>
        </Pressable>
        {!!price && <Text numberOfLines={1} style={{ marginTop: 6, fontFamily: font.s, fontSize: 13, color: 'rgba(255,255,255,.9)' }}>{price}</Text>}
      </View>
      {look.weeklyBookings > 0 && (
        <View style={{ position: 'absolute', left: 16, bottom: tabH + 58, height: 28, paddingHorizontal: 12, borderRadius: 14, backgroundColor: 'rgba(255,255,255,.16)', flexDirection: 'row', alignItems: 'center', gap: 7 }}>
          <View style={{ width: 7, height: 7, borderRadius: 4, backgroundColor: '#ff7a98' }} />
          <Text style={{ fontFamily: font.s, fontSize: 12, color: '#fff' }}>{tr('proofWeek').replace('{n}', String(look.weeklyBookings))}</Text>
        </View>
      )}
      <View style={{ position: 'absolute', left: 16, right: 16, bottom: tabH + 8, flexDirection: 'row', gap: 10 }}>
        <Pressable onPress={want} accessibilityRole="button" style={{ flex: 1, height: 50, borderRadius: 25, backgroundColor: '#6f52ed', alignItems: 'center', justifyContent: 'center', boxShadow: '0 10px 24px -8px rgba(91,63,214,.6)' } as any}>
          <Text style={{ fontFamily: font.b, fontSize: 16, color: '#fff' }}>{tr('wantLook')}</Text>
        </Pressable>
        <Pressable onPress={salon} accessibilityLabel={look.salonName} style={{ width: 50, height: 50, borderRadius: 25, backgroundColor: 'rgba(255,255,255,.2)', alignItems: 'center', justifyContent: 'center' }}><Icon name="chev" size={22} color="#fff" /></Pressable>
      </View>
    </View>
  );
});

export default function Looks() {
  const { t: tr } = useI18n(); const ins = useSafeAreaInsets(); const { height } = useWindowDimensions();
  const [mode, setMode] = useState(0);
  const [rows, setRows] = useState<Look[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [rx, setRx] = useState<Record<string, Rx>>({});
  const rxRef = useRef(rx); rxRef.current = rx;
  const tabH = 58 + ins.bottom;
  const load = useCallback((m: number) => { setLoaded(false); api.looks(MODES[m], 24).then((r) => { setRows(r); setRx((c) => { const n = { ...c }; r.forEach((l) => { if (!n[l.id]) n[l.id] = { liked: false, saved: l.savedByMe }; }); return n; }); }).finally(() => setLoaded(true)); }, []);
  useEffect(() => { load(mode); }, [mode, load]);
  useFocusEffect(useCallback(() => undefined, []));

  const react = useCallback((l: Look, kind: 'like' | 'save', force?: boolean) => {
    const tok = getSession()?.token;
    if (!tok) { router.push('/auth' as any); return; }
    const cur = rxRef.current[l.id] ?? { liked: false, saved: false };
    const key = kind === 'like' ? 'liked' : 'saved';
    const on = force ?? !cur[key];
    if (kind === 'like' && force && cur.liked) { Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => {}); return; }
    Haptics.impactAsync(on ? Haptics.ImpactFeedbackStyle.Medium : Haptics.ImpactFeedbackStyle.Light).catch(() => {});
    setRx((c) => ({ ...c, [l.id]: { ...(c[l.id] ?? cur), [key]: on } }));
    api.lookReact(tok, l.id, kind, on).catch(() => setRx((c) => ({ ...c, [l.id]: { ...(c[l.id] ?? cur), [key]: !on } })));
  }, []);
  const onLike = useCallback((l: Look, on?: boolean) => react(l, 'like', on), [react]);
  const onSave = useCallback((l: Look) => react(l, 'save'), [react]);

  return (
    <View style={{ flex: 1, backgroundColor: '#000' }}>
      <FlashList
        data={rows}
        keyExtractor={(l) => l.id}
        getItemType={() => 'look'}
        renderItem={({ item }) => <Row look={item} h={height} tabH={tabH} top={ins.top + 8} rx={rx[item.id] ?? { liked: false, saved: item.savedByMe }} onLike={onLike} onSave={onSave} mode={mode} setMode={setMode} tr={tr} />}
        pagingEnabled
        snapToInterval={height}
        snapToAlignment="start"
        decelerationRate="fast"
        disableIntervalMomentum
        showsVerticalScrollIndicator={false}
        overScrollMode="never"
        extraData={rx}
        drawDistance={height}
      />
      {loaded && rows.length === 0 && <View style={[StyleSheet.absoluteFill, { alignItems: 'center', justifyContent: 'center' }]} pointerEvents="none"><Text style={{ fontFamily: font.b, fontSize: 16, color: '#fff' }}>{tr('noLooks')}</Text></View>}
      {rows.length === 0 && (
        <View style={{ position: 'absolute', top: ins.top + 8, left: 0, right: 0, flexDirection: 'row', justifyContent: 'center', gap: 22 }}>
          {SEGS.map((k, i) => <Pressable key={k} noScale onPress={() => setMode(i)}><Text style={{ fontFamily: font.s, fontSize: 15.5, color: mode === i ? '#fff' : 'rgba(255,255,255,.72)' }}>{tr(k)}</Text></Pressable>)}
        </View>
      )}
    </View>
  );
}
