import React, { memo, useEffect } from 'react';
import { Tabs } from 'expo-router';
import { Platform, Pressable as RNPressable, StyleSheet, View } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withSequence, withSpring, withTiming } from 'react-native-reanimated';
import { LinearGradient } from 'expo-linear-gradient';
import { Text } from '@/components/Text';
import { BlurView } from 'expo-blur';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import * as Haptics from 'expo-haptics';
import { Icon } from '@/components/Icon';
import { useTheme } from '@/theme/ThemeContext';
import { font } from '@/theme/tokens';
import { useI18n } from '@/i18n';
import { useNavBadges } from '@/lib/nav-badges';

const ITEMS = [
  { name: 'index', icon: 'home', k: 'tabHome' }, { name: 'search', icon: 'search', k: 'tabSearch' }, { name: 'looks', icon: 'spark', k: 'tabLooks' },
  { name: 'bookings', icon: 'cal', k: 'tabBookings' }, { name: 'me', icon: 'user', k: 'tabMe' },
] as const;
const PILL_W = 56; const PILL_H = 32; const TOP = 6; const BAR = 58; const MIN_BOTTOM = 8; // Android 3-button nav reports inset 0: keep air under the labels

/** Nav bar v2 (artifact F61): flat, hairline top, 26px Phosphor icons (regular, fill when active), soft 56x32 pill that springs between tabs,
 *  labels always visible 10.5/600, badges on bookings/me, small gradient dot on looks when there is something new. */
const TabItem = memo(function TabItem({ icon, label, on, badge, dot, col, onPress, onLongPress, ring }: {
  icon: string; label: string; on: boolean; badge: number; dot: boolean; col: string; ring: string; onPress: () => void; onLongPress: () => void;
}) {
  const sc = useSharedValue(1);
  useEffect(() => { if (on) sc.value = withSequence(withTiming(1.12, { duration: 80 }), withSpring(1, { damping: 12, stiffness: 320 })); }, [on, sc]);
  const st = useAnimatedStyle(() => ({ transform: [{ scale: sc.value }] }));
  return (
    <RNPressable accessibilityRole="tab" accessibilityState={{ selected: on }} accessibilityLabel={label} onPress={onPress} onLongPress={onLongPress}
      android_ripple={null} style={{ flex: 1, alignItems: 'center', paddingTop: TOP, gap: 4, minHeight: 48 }}>
      <View style={{ width: PILL_W, height: PILL_H, alignItems: 'center', justifyContent: 'center' }}>
        <Animated.View style={st}><Icon name={icon} filled={on} size={26} color={col} bold={on && icon === 'search'} /></Animated.View>
        {badge > 0 && (
          <View style={{ position: 'absolute', top: -2, right: 5, minWidth: 16, height: 16, paddingHorizontal: 4, borderRadius: 8, backgroundColor: '#e5484d', alignItems: 'center', justifyContent: 'center', borderWidth: 2, borderColor: ring, boxSizing: 'content-box' } as any}>
            <Text style={{ fontFamily: font.b, fontSize: 10, lineHeight: 12, color: '#fff' }}>{badge > 99 ? '99+' : badge}</Text>
          </View>
        )}
        {dot && !on && <LinearGradient colors={['#ff7aa2', '#6f52ed']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={{ position: 'absolute', top: 0, right: 8, width: 8, height: 8, borderRadius: 4, borderWidth: 2, borderColor: ring, boxSizing: 'content-box' } as any} />}
      </View>
      <Text style={{ fontFamily: font.s, fontSize: 10.5, letterSpacing: 0.1, color: col }} numberOfLines={1}>{label}</Text>
    </RNPressable>
  );
});

function TabBar({ state, navigation }: any) {
  const { t } = useTheme(); const { t: tr } = useI18n(); const ins = useSafeAreaInsets(); const nb = useNavBadges();
  const w = useSharedValue(0); const x = useSharedValue(state.index); const ready = useSharedValue(0);
  useEffect(() => { x.value = ready.value ? withSpring(state.index, { stiffness: 420, damping: 34, mass: 1 }) : state.index; }, [state.index, x, ready]);
  const pill = useAnimatedStyle(() => { const cell = w.value / ITEMS.length; return { opacity: ready.value, transform: [{ translateX: x.value * cell + (cell - PILL_W) / 2 }] }; });
  const dk = t.dark || state.index === 2; // looks feed is a full-bleed dark photo (artifact F03): dark bar there
  const on = dk ? '#d9cffd' : '#5b3fd6'; const off = dk ? '#a69fbd' : '#6b6158';
  const ring = dk ? '#14111d' : '#fbf7f2'; const bot = Math.max(ins.bottom, MIN_BOTTOM);
  return (
    <View style={{ position: 'absolute', left: 0, right: 0, bottom: 0, height: BAR + bot, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: dk ? 'rgba(255,255,255,.08)' : 'rgba(29,23,48,.14)', backgroundColor: Platform.OS === 'android' || state.index === 2 ? (dk ? '#14111d' : '#fbf7f2') : t.tabBg, overflow: 'hidden' }}>
      {Platform.OS !== 'android' && <BlurView intensity={50} tint={dk ? 'dark' : 'light'} style={StyleSheet.absoluteFill} />}
      <View style={{ flexDirection: 'row', paddingHorizontal: 6 }} onLayout={(e) => { w.value = e.nativeEvent.layout.width - 12; ready.value = 1; x.value = state.index; }}>
        <Animated.View pointerEvents="none" style={[{ position: 'absolute', left: 6, top: TOP, width: PILL_W, height: PILL_H, borderRadius: PILL_H / 2, backgroundColor: dk ? 'rgba(160,138,255,.2)' : 'rgba(111,82,237,.12)' }, pill]} />
        {ITEMS.map((it, i) => {
          const route = state.routes[i]; const isOn = state.index === i;
          return (
            <TabItem key={it.name} icon={it.icon} label={tr(it.k)} on={isOn} col={isOn ? on : off} ring={ring}
              badge={it.name === 'bookings' ? nb.bookings : it.name === 'me' ? nb.me : 0} dot={it.name === 'looks' && nb.looksNew}
              onPress={() => {
                const ev = navigation.emit({ type: 'tabPress', target: route.key, canPreventDefault: true });
                if (!isOn && !ev.defaultPrevented) { Haptics.selectionAsync().catch(() => {}); navigation.navigate(route.name); }
              }}
              onLongPress={() => navigation.emit({ type: 'tabLongPress', target: route.key })} />
          );
        })}
      </View>
    </View>
  );
}
export default function TabsLayout() {
  // lazy mount on first visit, then stay mounted (state preserved); no unmount on blur.
  return <Tabs tabBar={(p) => <TabBar {...p} />} screenOptions={{ headerShown: false, lazy: true, animation: 'none' }}>{ITEMS.map((i) => <Tabs.Screen key={i.name} name={i.name} />)}</Tabs>;
}
