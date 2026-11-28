import React from 'react';
import { View } from 'react-native';
import { Pressable } from '@/components/Pressable';
import { Text } from '@/components/Text';
import { router } from 'expo-router';
import { useTheme } from '@/theme/ThemeContext';
import { Icon } from './Icon';
import { font } from '@/theme/tokens';

/** Artifact .circ back button: 40px round, 44px touch area. */
export function BackCircle({ onPress, label = 'Back' }: { onPress?: () => void; label?: string }) {
  const { t } = useTheme();
  return (
    <Pressable onPress={onPress ?? (() => router.back())} accessibilityRole="button" accessibilityLabel={label} hitSlop={2}
      style={{ width: 40, height: 40, borderRadius: 20, backgroundColor: t.surface, alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: t.line }}>
      <Icon name="back" size={18} color={t.ink} />
    </Pressable>
  );
}

/** Artifact .nav: back circle, centred title (15/800) with a 12/600 muted subtitle, 40px spacer. */
export function BookNav({ title, sub, onBack }: { title: string; sub?: string; onBack?: () => void }) {
  const { t } = useTheme();
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', height: 48 }}>
      <BackCircle onPress={onBack} />
      <View style={{ flex: 1, alignItems: 'center' }}>
        <Text style={{ fontFamily: font.x, fontSize: 15, color: t.ink, lineHeight: 18 }}>{title}</Text>
        {sub ? <Text style={{ fontFamily: font.s, fontSize: 12, color: t.muted, lineHeight: 15 }}>{sub}</Text> : null}
      </View>
      <View style={{ width: 40 }} />
    </View>
  );
}

/** Artifact .steps: 5px bars, violet when done. */
export function Steps({ done, total = 3 }: { done: number; total?: number }) {
  const { t } = useTheme();
  return (
    <View style={{ flexDirection: 'row', gap: 6, marginTop: 6, marginBottom: 14 }}>
      {Array.from({ length: total }).map((_, i) => (
        <View key={i} style={{ flex: 1, height: 5, borderRadius: 3, backgroundColor: i < done ? t.violet : t.line }} />
      ))}
    </View>
  );
}

const AZ_DAY = ['B.', 'B.e.', 'Ç.a.', 'Ç.', 'C.a.', 'C.', 'Ş.'];
const AZ_DAY_LONG = ['bazar', 'bazar ertəsi', 'çərşənbə axşamı', 'çərşənbə', 'cümə axşamı', 'cümə', 'şənbə'];
const AZ_MONTH = ['yanvar', 'fevral', 'mart', 'aprel', 'may', 'iyun', 'iyul', 'avqust', 'sentyabr', 'oktyabr', 'noyabr', 'dekabr'];
export const isoDate = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
export const parseIso = (s: string) => { const [y, m, d] = s.slice(0, 10).split('-').map(Number); return new Date(y, m - 1, d); };
export const dayShort = (iso: string) => AZ_DAY[parseIso(iso).getDay()];
export const dayLong = (iso: string) => AZ_DAY_LONG[parseIso(iso).getDay()];
export const monthName = (d: Date) => AZ_MONTH[d.getMonth()];
/** "Ç., 25 noyabr" style label used on the summary bars. */
export const dateLabel = (iso: string) => { const d = parseIso(iso); return `${dayShort(iso)} ${d.getDate()} ${AZ_MONTH[d.getMonth()]}`; };

/** "1 saat 40 dəq", "1 saat", "40 dəq". */
export function fmtDur(min: number) {
  const h = Math.floor(min / 60); const m = min % 60;
  return [h ? `${h} saat` : '', m ? `${m} dəq` : ''].filter(Boolean).join(' ') || '0 dəq';
}
/** `35 ₼`; for a "from" price (`priceType` FROM, or a total that includes one) `35 ₼-dan`. */
export const fmtPrice = (n: number | null | undefined, priceType?: string | boolean | null, priceMax?: number | null) => {
  if (n == null) return '';
  if (priceType === 'RANGE' && priceMax != null && priceMax > n) return `${Math.round(n)}–${Math.round(priceMax)} ₼`;
  return `${Math.round(n)} ₼${priceType === 'FROM' || priceType === 'RANGE' || priceType === true ? '-dan' : ''}`;
};
/** Does a list of services contain a price that is not exact (a total over it reads "…-dan")? */
export const isInexact = (xs: { priceType?: string | null }[]) => xs.some((x) => x.priceType === 'FROM' || x.priceType === 'RANGE');

/** Replaces {key} placeholders in an i18n string. */
export const fill = (s: string, v: Record<string, string>) => s.replace(/\{(\w+)\}/g, (_, k) => v[k] ?? '');
/** Adds minutes to an HH:mm string. */
export const addMin = (hm: string, m: number) => { const [h, mi] = hm.split(':').map(Number); const x = h * 60 + mi + m; return `${String(Math.floor(x / 60) % 24).padStart(2, '0')}:${String(x % 60).padStart(2, '0')}`; };
