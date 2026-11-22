import React from 'react';
import { Tabs } from 'expo-router';
import { Platform, Pressable, Text, View } from 'react-native';
import { BlurView } from 'expo-blur';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import * as Haptics from 'expo-haptics';
import { Icon } from '@/components/Icon';
import { useTheme } from '@/theme/ThemeContext';
import { ctaShadow, font } from '@/theme/tokens';
import { useI18n } from '@/i18n';

const ITEMS = [
  { name: 'index', icon: 'home', k: 'tabHome' }, { name: 'search', icon: 'search', k: 'tabSearch' }, { name: 'looks', icon: 'spark', k: 'tabLooks', pill: true },
  { name: 'bookings', icon: 'cal', k: 'tabBookings' }, { name: 'me', icon: 'user', k: 'tabMe' },
];
/** Artifact .tabs: 86 high (incl. home indicator), pad 8/10, label 10.5/600, 24px icons, Görünüşlər = 42x26 violet pill. */
function TabBar({ state, navigation }: any) {
  const { t } = useTheme(); const { t: tr } = useI18n(); const ins = useSafeAreaInsets();
  return (
    <View style={{ position: 'absolute', left: 0, right: 0, bottom: 0, height: 52 + Math.max(ins.bottom, 8), borderTopWidth: 1, borderTopColor: t.line, backgroundColor: Platform.OS === 'android' ? t.canvas : t.tabBg }}>
      {Platform.OS === 'ios' && <BlurView intensity={40} tint={t.dark ? 'dark' : 'light'} style={{ position: 'absolute', inset: 0 }} />}
      <View style={{ flexDirection: 'row', paddingTop: 8, paddingHorizontal: 10 }}>
        {ITEMS.map((it, i) => {
          const on = state.index === i; const col = on ? t.violet : t.muted;
          return (
            <Pressable key={it.name} accessibilityRole="tab" accessibilityState={{ selected: on }} accessibilityLabel={tr(it.k)} style={{ flex: 1, alignItems: 'center', gap: 3 }}
              onPress={() => { Haptics.selectionAsync().catch(() => {}); navigation.navigate(it.name); }}>
              {it.pill ? (
                <View style={{ width: 42, height: 26, marginTop: -1, borderRadius: 12, backgroundColor: t.violet, alignItems: 'center', justifyContent: 'center', ...ctaShadow, shadowRadius: 7, shadowOffset: { width: 0, height: 6 } }}><Icon name="spark" size={20} color="#fff" /></View>
              ) : <Icon name={it.icon} size={24} color={col} />}
              <Text style={{ fontFamily: font.s, fontSize: 10.5, color: col }}>{tr(it.k)}</Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}
export default function TabsLayout() {
  return <Tabs tabBar={(p) => <TabBar {...p} />} screenOptions={{ headerShown: false }}>{ITEMS.map((i) => <Tabs.Screen key={i.name} name={i.name} />)}</Tabs>;
}
