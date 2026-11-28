import React, { useEffect, useMemo, useState } from 'react';
import { ScrollView, View } from 'react-native';
import { Pressable } from '@/components/Pressable';
import { Text } from '@/components/Text';
import { router, useLocalSearchParams } from 'expo-router';
import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTheme } from '@/theme/ThemeContext';
import { useI18n } from '@/i18n';
import { Icon } from '@/components/Icon';
import { Button, Skeleton } from '@/components/ui';
import { BookNav, Steps, fmtDur, fmtPrice, isInexact } from '@/components/booking-ui';
import { salonProfile, type BookService, type SalonBook } from '@/lib/api-booking';
import { useBooking } from '@/lib/booking-state';
import { aura, font } from '@/theme/tokens';

/** F06 banner copy (AZ, as in the frame). Not in i18n yet: the look banner exists only in this screen. */
const FROM_LOOK = 'Görünüşdən gəldiniz';
const FROM_LOOK_TEXT = (title: string) => `«${title}» üçün xidmət seçildi`;

/** F06: services and basket. */
export default function Services() {
  const { salonId = '', look, lookTitle, lookPhoto, serviceIds } = useLocalSearchParams<{ salonId: string; look?: string; lookTitle?: string; lookPhoto?: string; serviceIds?: string }>();
  const { t } = useTheme(); const { t: tr } = useI18n(); const ins = useSafeAreaInsets();
  const bk = useBooking();
  const [salon, setSalon] = useState<SalonBook | null | undefined>(undefined);
  const [cat, setCat] = useState<string | null>(null);

  useEffect(() => { bk.start(salonId); }, [salonId]); // eslint-disable-line react-hooks/exhaustive-deps
  // F06: a look hands over its service ids (comma-separated); they start selected in the basket.
  useEffect(() => { if (!salon || !serviceIds) return; const ids = serviceIds.split(','); bk.patch({ services: salon.services.filter((x) => ids.includes(x.id)) }); }, [salon, serviceIds]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { let live = true; setSalon(undefined); salonProfile(salonId).then((s) => { if (live) { setSalon(s); bk.patch({ salon: s }); } }); return () => { live = false; }; }, [salonId]);

  const hasCombos = (salon?.services ?? []).some((s) => s.combo);
  const cats = useMemo(() => [...Array.from(new Set((salon?.services ?? []).filter((s) => !s.combo).map((s) => s.category).filter(Boolean) as string[])), ...(hasCombos ? ['Dəstlər'] : [])], [salon, hasCombos]);
  const active = cat ?? cats[0] ?? null;
  const rows = (salon?.services ?? []).filter((s) => !active || (active === 'Dəstlər' ? !!s.combo : !s.combo && s.category === active));
  const picked = (id: string) => bk.services.some((s) => s.id === id);
  const toggle = (s: BookService) => bk.patch({ services: picked(s.id) ? bk.services.filter((x) => x.id !== s.id) : [...bk.services, s] });
  const total = bk.services.reduce((a, s) => a + (s.price ?? 0), 0);
  const mins = bk.services.reduce((a, s) => a + s.durationMinutes, 0);

  return (
    <View style={{ flex: 1, backgroundColor: t.canvas }}>
      <ScrollView contentContainerStyle={{ paddingTop: ins.top + 10, paddingHorizontal: 16, paddingBottom: 140 }} showsVerticalScrollIndicator={false}>
        <BookNav title={tr('bkServices')} sub={salon?.name} />
        <Steps done={1} />
        {look ? (
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, padding: 10, borderRadius: 20, overflow: 'hidden', marginBottom: 14 }}>
            <LinearGradient colors={[...aura]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={{ position: 'absolute', left: 0, right: 0, top: 0, bottom: 0 }} />
            {lookPhoto ? <Image source={{ uri: lookPhoto }} style={{ width: 48, height: 58, borderRadius: 14 }} contentFit="cover" accessibilityIgnoresInvertColors /> : null}
            <View style={{ flex: 1, minWidth: 0 }}>
              <Text style={{ fontFamily: font.b, fontSize: 14.5, color: t.ink }}>{FROM_LOOK}</Text>
              {lookTitle ? <Text style={{ fontFamily: font.s, fontSize: 13, lineHeight: 18, color: '#3a3150' }}>{FROM_LOOK_TEXT(lookTitle)}</Text> : null}
            </View>
            <View style={{ width: 28, height: 28, borderRadius: 14, backgroundColor: '#fff', alignItems: 'center', justifyContent: 'center' }}>
              <Icon name="check" size={16} color={t.violet} />
            </View>
          </View>
        ) : null}
        {salon === undefined ? <Skeleton w="100%" h={200} r={20} /> : salon === null ? (
          <Text style={{ fontFamily: font.s, fontSize: 14, color: t.muted, marginTop: 24 }}>{tr('error')}</Text>
        ) : rows.length === 0 && bk.services.length === 0 ? (
          <Text style={{ fontFamily: font.s, fontSize: 14, color: t.muted, marginTop: 24 }}>{tr('bkNoServices')}</Text>
        ) : (
          <>
            {cats.length > 0 && (
              <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8, paddingVertical: 6 }} style={{ marginHorizontal: -16, paddingHorizontal: 16 }}>
                {cats.map((c) => {
                  const on = c === active;
                  return (
                    <Pressable key={c} onPress={() => setCat(c)} accessibilityRole="button" accessibilityState={{ selected: on }}
                      style={{ minHeight: 44, justifyContent: 'center', paddingHorizontal: 14, borderRadius: 999, backgroundColor: on ? t.ink : t.surface, borderWidth: on ? 0 : 1, borderColor: t.line }}>
                      <Text style={{ fontFamily: font.s, fontSize: 13.5, color: on ? t.canvas : t.ink }}>{c}</Text>
                    </Pressable>
                  );
                })}
              </ScrollView>
            )}
            {rows.map((s) => {
              const on = picked(s.id);
              return (
                <View key={s.id} style={{ flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 14, borderBottomWidth: 1, borderBottomColor: t.line }}>
                  <View style={{ flex: 1, minWidth: 0 }}>
                    <Text style={{ fontFamily: font.b, fontSize: 15.5, color: t.ink }}>{s.name}</Text>
                    <Text style={{ fontFamily: font.s, fontSize: 13, color: t.muted, marginTop: 2 }}>{[fmtDur(s.durationMinutes), s.combo ? (s.steps ?? []).map((x) => x.name).join(' + ') : (salon?.staff ?? []).filter((p) => p.serviceIds.includes(s.id)).map((p) => p.name.split(' ')[0]).join(', ')].filter(Boolean).join(' · ')}</Text>
                  </View>
                  <Text style={{ fontFamily: font.b, fontSize: 15.5, color: t.ink }}>{s.price != null ? fmtPrice(s.price, s.priceType, s.priceMax) : ''}</Text>
                  <Pressable onPress={() => toggle(s)} accessibilityRole="checkbox" accessibilityState={{ checked: on }} accessibilityLabel={s.name}
                    style={{ width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center' }}>
                    <View style={{ width: 36, height: 36, borderRadius: 18, alignItems: 'center', justifyContent: 'center', backgroundColor: on ? t.violet : 'transparent', borderWidth: on ? 0 : 1.5, borderColor: t.ink3 }}>
                      <Icon name={on ? 'check' : 'plus'} size={18} color={on ? '#fff' : t.ink} />
                    </View>
                  </Pressable>
                </View>
              );
            })}
          </>
        )}
      </ScrollView>
      {bk.services.length > 0 && (
        <View style={{ position: 'absolute', left: 12, right: 12, bottom: ins.bottom + 12, height: 70, borderRadius: 24, backgroundColor: t.surface, borderWidth: 1, borderColor: t.line, flexDirection: 'row', alignItems: 'center', paddingLeft: 16, paddingRight: 8, gap: 12 }}>
          <View style={{ width: 34, height: 34, borderRadius: 17, backgroundColor: t.vsoft, alignItems: 'center', justifyContent: 'center' }}>
            <Text style={{ fontFamily: font.x, fontSize: 15, color: t.ink }}>{bk.services.length}</Text>
          </View>
          <View style={{ flex: 1 }}>
            <Text style={{ fontFamily: font.s, fontSize: 12.5, color: '#cfc7e6' }}>{fmtDur(mins)}</Text>
            <Text style={{ fontFamily: font.b, fontSize: 17, color: '#fff' }}>{fmtPrice(total, isInexact(bk.services))}</Text>
          </View>
          <Button label={tr('bkContinue')} onPress={() => router.push(`/book/${salonId}/time` as any)} style={{ height: 52, paddingHorizontal: 20 }} />
        </View>
      )}
    </View>
  );
}
