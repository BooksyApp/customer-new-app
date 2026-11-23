import React from 'react';
import { Tabs } from 'expo-router';
import { Platform, View } from 'react-native';
import { Pressable } from '@/components/Pressable';
import { Text } from '@/components/Text';
import { BlurView } from 'expo-blur';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import * as Haptics from 'expo-haptics';
import { Icon } from '@/components/Icon';
import { useTheme } from '@/theme/ThemeContext';
import { font } from '@/theme/tokens';
import { useI18n } from '@/i18n';

const ITEMS = [
  { name: 'index', icon: 'home', k: 'tabHome' }, { name: 'search', icon: 'search', k: 'tabSearch' }, { name: 'looks', icon: 'spark', k: 'tabLooks', pill: true },
  { name: 'bookings', icon: 'cal', k: 'tabBookings' }, { name: 'me', icon: 'user', k: 'tabMe' },
];
/** Artifact .tabs: 86 high (incl. home indicator), pad 8/10, label 10.5/600, 24px icons, Görünüşlər = 42x26 violet pill. */
function TabBar({ state, navigation }: any) {
  const { t } = useTheme(); const { t: tr } = useI18n(); const ins = useSafeAreaInsets();
  return (
    <View style={{ position: 'absolute', left: 0, right: 0, bottom: 0, height: 58 + ins.bottom, borderTopWidth: 1, borderTopColor: t.line, backgroundColor: t.tabBg, overflow: 'hidden' }}>
      <BlurView intensity={40} tint={t.dark ? 'dark' : 'light'} experimentalBlurMethod="dimezisBlurView" style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0 }} />
      <View style={{ flexDirection: 'row', paddingTop: 8, paddingHorizontal: 10, paddingBottom: ins.bottom }}>
        {ITEMS.map((it, i) => {
          const on = state.index === i; const col = on ? t.violet : t.muted;
          return (
            <Pressable key={it.name} accessibilityRole="tab" accessibilityState={{ selected: on }} accessibilityLabel={tr(it.k)} style={{ flex: 1, alignItems: 'center', gap: 3 }}
              onPress={() => { Haptics.selectionAsync().catch(() => {}); navigation.navigate(it.name); }}>
              {it.pill ? (
                <View style={{ width: 42, height: 26, marginTop: -1, borderRadius: 12, backgroundColor: t.violet, alignItems: 'center', justifyContent: 'center', boxShadow: '0 6px 14px -6px rgba(111,82,237,.8)' } as any}><Icon name="spark" size={20} color="#fff" /></View>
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
