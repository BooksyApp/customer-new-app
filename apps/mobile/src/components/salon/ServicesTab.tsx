import React, { useMemo, useState } from 'react';
import { ScrollView, View } from 'react-native';
import { Pressable } from '@/components/Pressable';
import { Text } from '@/components/Text';
import { useTheme } from '@/theme/ThemeContext';
import { font } from '@/theme/tokens';
import { Icon } from '@/components/Icon';
import { Photo } from '@/components/ui';
import { duration, money } from '@/lib/format';
import type { SalonService, SalonStaff } from '@/lib/api-salon';

/** Artifact F13: most booked services as large tiles, category chips, then the photo list with a + toggle. */
const COMBOS = 'Dəstlər';
/** `30 ₼`, FROM `30 ₼-dan`, RANGE `30–50 ₼` (`30 ₼-dan` while the top is unknown). */
const priceTxt = (s: SalonService, currency: string | null) => (s.priceType === 'RANGE' && s.priceMax != null && s.priceMax > s.price ? `${String(s.price).replace('.', ',')}–${money(s.priceMax, currency)}`
  : `${money(s.price, currency)}${s.priceType === 'FROM' || s.priceType === 'RANGE' ? '-dan' : ''}`);
export function ServicesTab({ services, staff, currency, picked, onToggle }: { services: SalonService[]; staff: SalonStaff[]; currency: string | null; picked: Record<string, boolean>; onToggle: (id: string) => void }) {
  const { t } = useTheme();
  const [cat, setCat] = useState<string | null>(null);

  const cats = useMemo(() => {
    const m = new Map<string, number>();
    services.forEach((s) => { if (s.category) m.set(s.category, (m.get(s.category) ?? 0) + 1); });
    return [...m.entries()];
  }, [services]);
  // Combos have no category: they get their own chip, only when the salon has any.
  const combos = useMemo(() => services.filter((s) => s.combo), [services]);
  const active = cat ?? cats[0]?.[0] ?? (combos.length ? COMBOS : '');
  const list = active === COMBOS ? combos : cats.length ? services.filter((s) => s.category === active && !s.combo) : services;
  // Only services that were really booked in the last 30 days; stable sort keeps list order on ties.
  const top = useMemo(() => services.filter((s) => s.bookingCount30d > 0).sort((a, b) => b.bookingCount30d - a.bookingCount30d).slice(0, 3), [services]);
  const leader = top.length > 0 && (top.length === 1 || top[0].bookingCount30d > top[1].bookingCount30d);
  const staffFor = (id: string) => staff.filter((x) => x.serviceIds.includes(id)).map((x) => x.fullName.split(' ')[0]).join(', ');
  const toggle = onToggle;

  return (
    <View>
      {top.length > 0 && (
        <>
          <View style={{ flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between', marginTop: 14, marginBottom: 12 }}>
            <Text style={{ fontFamily: font.x, fontSize: 20, color: t.ink }}>Ən çox seçilən</Text>
            <Text style={{ fontFamily: font.s, fontSize: 13, color: t.vtext }}>{`Hamısı ${services.length}`}</Text>
          </View>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginHorizontal: -16 }} contentContainerStyle={{ gap: 10, paddingHorizontal: 16 }}>
            {top.map((s, i) => (
              <Pressable key={s.id} onPress={() => toggle(s.id)} accessibilityRole="button" accessibilityLabel={s.name}
                style={{ width: 150, height: 188, borderRadius: 16, overflow: 'hidden', backgroundColor: t.fill }}>
                <Photo uri={s.photoUrl} name={s.name} w={300} style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0 }} />
                <View style={{ position: 'absolute', left: 0, right: 0, top: 0, bottom: 0, backgroundColor: 'rgba(29,23,48,.25)' }} />
                {i === 0 && leader && (
                  <View style={{ position: 'absolute', top: 8, left: 8, flexDirection: 'row', alignItems: 'center', gap: 5, height: 24, paddingHorizontal: 9, borderRadius: 999, backgroundColor: 'rgba(255,255,255,.92)' }}>
                    <Icon name="fire" size={13} color={t.violet} filled />
                    <Text style={{ fontFamily: font.b, fontSize: 11.5, color: '#1d1730' }}>Top</Text>
                  </View>
                )}
                <View style={{ position: 'absolute', top: 8, right: 8, width: 30, height: 30, borderRadius: 15, backgroundColor: picked[s.id] ? t.violet : '#fff', alignItems: 'center', justifyContent: 'center' }}>
                  <Icon name={picked[s.id] ? 'check' : 'plus'} size={16} color={picked[s.id] ? '#fff' : t.violet} />
                </View>
                <View style={{ position: 'absolute', left: 10, right: 10, bottom: 10 }}>
                  <Text numberOfLines={2} style={{ fontFamily: font.b, fontSize: 14.5, color: '#fff' }}>{s.name}</Text>
                  <Text style={{ fontFamily: font.s, fontSize: 12, color: 'rgba(255,255,255,.9)', marginTop: 2 }}>{[duration(s.durationMinutes), priceTxt(s, currency)].join(' · ')}</Text>
                  <Text style={{ fontFamily: font.s, fontSize: 11.5, color: 'rgba(255,255,255,.75)', marginTop: 1 }}>{`Bu ay ${s.bookingCount30d} rezerv`}</Text>
                </View>
              </Pressable>
            ))}
          </ScrollView>
        </>
      )}

      {(cats.length > 0 || combos.length > 0) && (
        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginHorizontal: -16, marginTop: 16 }} contentContainerStyle={{ gap: 8, paddingHorizontal: 16 }}>
          {cats.map(([name, n]) => {
            const on = name === active;
            return (
              <Pressable key={name} onPress={() => setCat(name)} accessibilityRole="button" accessibilityState={{ selected: on }}
                style={{ height: 38, justifyContent: 'center', paddingHorizontal: 15, borderRadius: 999, backgroundColor: on ? t.ink : t.surface, borderWidth: on ? 0 : 1, borderColor: t.line }}>
                <Text style={{ fontFamily: font.s, fontSize: 14, color: on ? t.canvas : t.ink }}>{`${name} · ${n}`}</Text>
              </Pressable>
            );
          })}
          {combos.length > 0 && (
            <Pressable onPress={() => setCat(COMBOS)} accessibilityRole="button" accessibilityState={{ selected: active === COMBOS }}
              style={{ height: 38, justifyContent: 'center', paddingHorizontal: 15, borderRadius: 999, backgroundColor: active === COMBOS ? t.ink : t.surface, borderWidth: active === COMBOS ? 0 : 1, borderColor: t.line }}>
              <Text style={{ fontFamily: font.s, fontSize: 14, color: active === COMBOS ? t.canvas : t.ink }}>{`${COMBOS} · ${combos.length}`}</Text>
            </Pressable>
          )}
        </ScrollView>
      )}

      <View style={{ marginTop: 6 }}>
        {list.map((s) => (
          <View key={s.id} style={{ flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 11, borderBottomWidth: 1, borderBottomColor: t.line }}>
            <Photo uri={s.photoUrl} name={s.name} w={160} style={{ width: 56, height: 56, borderRadius: 14 }} />
            <View style={{ flex: 1, minWidth: 0 }}>
              <Text numberOfLines={1} style={{ fontFamily: font.b, fontSize: 15.5, color: t.ink }}>{s.name}</Text>
              <Text numberOfLines={s.combo ? 2 : 1} style={{ fontFamily: font.s, fontSize: 13, color: t.muted, marginTop: 2 }}>{(s.combo ? [s.steps.map((x) => x.name).join(' + '), duration(s.durationMinutes)] : [duration(s.durationMinutes), staffFor(s.id)]).filter(Boolean).join(' · ')}</Text>
            </View>
            <Text style={{ fontFamily: font.b, fontSize: 15.5, color: t.ink }}>{priceTxt(s, currency)}</Text>
            <Pressable onPress={() => toggle(s.id)} accessibilityRole="button" accessibilityLabel={s.name} accessibilityState={{ selected: !!picked[s.id] }}
              style={{ width: 44, height: 44, alignItems: 'center', justifyContent: 'center' }}>
              <View style={{ width: 36, height: 36, borderRadius: 18, alignItems: 'center', justifyContent: 'center', backgroundColor: picked[s.id] ? t.violet : t.surface, borderWidth: picked[s.id] ? 0 : 1, borderColor: t.line }}>
                <Icon name={picked[s.id] ? 'check' : 'plus'} size={18} color={picked[s.id] ? '#fff' : t.ink} />
              </View>
            </Pressable>
          </View>
        ))}
      </View>
    </View>
  );
}
