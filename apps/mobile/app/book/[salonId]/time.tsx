import React, { useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, Modal, ScrollView, View } from 'react-native';
import { Pressable } from '@/components/Pressable';
import { Text } from '@/components/Text';
import { router, useIsFocused, useLocalSearchParams } from 'expo-router';
import { Image } from 'expo-image';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTheme } from '@/theme/ThemeContext';
import { useI18n } from '@/i18n';
import { Icon } from '@/components/Icon';
import { Button, Ring } from '@/components/ui';
import { BookNav, Steps, dateLabel, dayLong, dayShort, fmtDur, fmtPrice, isoDate, monthName, parseIso } from '@/components/booking-ui';
import { basketDay, basketSlotsRange, basketIssueCodes, cachedDay, prefetchSlots, salonProfile, slotUnits, type BasketSlot, type BookService, type BookStaff } from '@/lib/api-booking';
import { useBooking } from '@/lib/booking-state';
import { font } from '@/theme/tokens';

const DAYS = 6;
const slotsKey = (s: BasketSlot) => s.startTime;
const group = (time: string) => { const h = Number(time.slice(0, 2)); return h < 12 ? 'morning' : h < 17 ? 'day' : 'evening'; };

/** F20: month view for a date outside the six-day strip. Past days are closed. */
function CalendarSheet({ open, value, onPick, onClose }: { open: boolean; value: string; onPick: (iso: string) => void; onClose: () => void }) {
  const { t } = useTheme(); const { t: tr } = useI18n(); const ins = useSafeAreaInsets();
  const today = useMemo(() => { const d = new Date(); d.setHours(0, 0, 0, 0); return d; }, []);
  const [month, setMonth] = useState(() => parseIso(value));
  const [sel, setSel] = useState(value);
  useEffect(() => { if (open) { setSel(value); setMonth(parseIso(value)); } }, [open, value]);
  const first = new Date(month.getFullYear(), month.getMonth(), 1);
  const lead = (first.getDay() + 6) % 7; // Monday first
  const count = new Date(month.getFullYear(), month.getMonth() + 1, 0).getDate();
  const cells: (Date | null)[] = [...Array(lead).fill(null), ...Array.from({ length: count }, (_, i) => new Date(month.getFullYear(), month.getMonth(), i + 1))];
  const dn = ['B.e.', 'Ç.a.', 'Ç.', 'C.a.', 'C.', 'Ş.', 'B.'];
  return (
    <Modal visible={open} transparent animationType="fade" onRequestClose={onClose}>
      <Pressable onPress={onClose} style={{ flex: 1, backgroundColor: 'rgba(20,14,36,.55)' }} accessibilityLabel={tr('bkClose')} />
      <View style={{ position: 'absolute', left: 0, right: 0, bottom: 0, backgroundColor: t.canvas, borderTopLeftRadius: 24, borderTopRightRadius: 24, paddingTop: 10, paddingHorizontal: 18, paddingBottom: ins.bottom + 24 }}>
        <View style={{ width: 40, height: 5, borderRadius: 3, backgroundColor: t.line, alignSelf: 'center', marginBottom: 16 }} />
        <Text style={{ fontFamily: font.x, fontSize: 22, color: t.ink }}>{tr('bkPickDay')}</Text>
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 14, marginBottom: 8 }}>
          <Pressable onPress={() => setMonth(new Date(month.getFullYear(), month.getMonth() - 1, 1))} accessibilityRole="button" accessibilityLabel={tr('bkPrevMonth')} style={{ width: 44, height: 44, alignItems: 'center', justifyContent: 'center' }}>
            <Icon name="back" size={16} color={t.ink} />
          </Pressable>
          <Text style={{ fontFamily: font.b, fontSize: 17, color: t.ink }}>{`${monthName(month)} ${month.getFullYear()}`}</Text>
          <Pressable onPress={() => setMonth(new Date(month.getFullYear(), month.getMonth() + 1, 1))} accessibilityRole="button" accessibilityLabel={tr('bkNextMonth')} style={{ width: 44, height: 44, alignItems: 'center', justifyContent: 'center' }}>
            <Icon name="chev" size={16} color={t.ink} />
          </Pressable>
        </View>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap' }}>
          {dn.map((d) => <Text key={d} style={{ width: `${100 / 7}%`, textAlign: 'center', fontFamily: font.b, fontSize: 11.5, color: t.muted, paddingVertical: 4 }}>{d}</Text>)}
          {cells.map((d, i) => {
            if (!d) return <View key={`e${i}`} style={{ width: `${100 / 7}%`, height: 44 }} />;
            const iso = isoDate(d); const past = d < today; const on = iso === sel;
            return (
              <Pressable key={iso} disabled={past} onPress={() => setSel(iso)} accessibilityRole="button" accessibilityState={{ selected: on, disabled: past }} accessibilityLabel={iso}
                style={{ width: `${100 / 7}%`, height: 44, alignItems: 'center', justifyContent: 'center' }}>
                <View style={{ width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center', backgroundColor: on ? t.violet : 'transparent', borderWidth: on || past ? 0 : 0 }}>
                  <Text style={{ fontFamily: on ? font.b : font.s, fontSize: 15, color: on ? '#fff' : past ? t.ink3 : t.ink, textDecorationLine: past ? 'line-through' : 'none' }}>{d.getDate()}</Text>
                </View>
              </Pressable>
            );
          })}
        </View>
        <View style={{ marginTop: 16 }}>
          <Button label={`${dateLabel(sel)} · ${tr('bkSeeTimes')}`} onPress={() => { onPick(sel); onClose(); }} style={{ width: '100%' }} />
        </View>
      </View>
    </Modal>
  );
}

/** F07: master per service, day and time. */
export default function TimeStep() {
  const { salonId = '', serviceIds } = useLocalSearchParams<{ salonId: string; serviceIds?: string }>();
  const { t } = useTheme(); const { t: tr } = useI18n(); const ins = useSafeAreaInsets();
  const bk = useBooking();
  // The salon page hands its picked services over as ?serviceIds=a,b; load the profile here and seed the basket, so the list is never shown again.
  const [ready, setReady] = useState(!serviceIds);
  useEffect(() => {
    if (!serviceIds) return;
    let live = true; bk.start(salonId);
    prefetchSlots(salonId, serviceIds.split(',')); // times start loading before the profile is back
    salonProfile(salonId).then((sp) => {
      if (!live) return;
      const ids = serviceIds.split(',');
      const picked = (sp?.services ?? []).filter((x) => ids.includes(x.id));
      if (!sp || !picked.length) { router.replace(`/book/${salonId}` as any); return; }
      bk.patch({ salon: sp, services: picked, staffByService: {}, date: null, time: null, slot: null }); setReady(true);
    });
    return () => { live = false; };
  }, [salonId, serviceIds]); // eslint-disable-line react-hooks/exhaustive-deps
  // One map of day -> slots for the current basket. Seeded from the cache, filled as days land; a day that is not in the map is still loading.
  const [byDate, setByDate] = useState<Record<string, BasketSlot[]>>({});
  const [cal, setCal] = useState(false);
  const today = useMemo(() => { const d = new Date(); d.setHours(0, 0, 0, 0); return d; }, []);
  const strip = useMemo(() => Array.from({ length: DAYS }, (_, i) => isoDate(new Date(today.getFullYear(), today.getMonth(), today.getDate() + i))), [today]);
  const date = bk.date ?? strip[0];
  const mins = bk.services.reduce((a, s) => a + s.durationMinutes, 0);
  // Only people who perform that service.
  const staffFor = (sv: BookService): BookStaff[] => (bk.salon?.staff ?? []).filter((p) => !p.serviceIds.length || p.serviceIds.includes(sv.id));
  const multi = bk.services.length > 1;
  const items = useMemo(() => bk.services.map((s) => ({ serviceId: s.id, staffId: bk.staffByService[s.id]?.id ?? null })), [bk.services, bk.staffByService]);
  const itemsKey = items.map((i) => `${i.serviceId}:${i.staffId ?? ''}`).join(',');

  // Only while this step is on screen: under the success screen an emptied basket must not pull the flow back to the service list.
  const focused = useIsFocused();
  useEffect(() => { if (focused && ready && !bk.services.length) router.replace(`/book/${salonId}` as any); }, [focused, ready, bk.services.length]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (!bk.date) bk.patch({ date: strip[0] }); }, [strip, bk.date]); // eslint-disable-line react-hooks/exhaustive-deps
  // The whole strip in one go (range endpoint, or per-day fallback with the selected date first). Starts as soon as the services are known.
  const dateRef = React.useRef(date); dateRef.current = date;
  useEffect(() => {
    if (!ready || !items.length) return;
    let live = true;
    const seed: Record<string, BasketSlot[]> = {};
    strip.forEach((d) => { const hit = cachedDay(salonId, items, d); if (hit) seed[d] = hit; });
    setByDate(seed);
    // The selected day on its own as well (one light request, ~0.2 s on staging), so its times show without waiting for the
    // whole strip: a 2-3 service range takes several times longer, one planner run per day.
    const sel = dateRef.current;
    if (!seed[sel] && strip.includes(sel)) basketDay(salonId, sel, items).then((sl) => { if (live) setByDate((m) => (m[sel] ? m : { ...m, [sel]: sl })); });
    basketSlotsRange(salonId, strip[0], DAYS, items, (d, sl) => { if (live) setByDate((m) => (m[d] === sl ? m : { ...m, [d]: sl })); }, dateRef.current).then(() => {
      // The salon page's prefetch may already have been in flight: that shared request never calls this screen's onDay, so take
      // every day it cached (else the other days stayed on a skeleton forever).
      if (live) setByDate((m) => { let n = m; strip.forEach((d) => { const hit = cachedDay(salonId, items, d); if (hit && !n[d]) n = { ...n, [d]: hit }; }); return n; });
      // A day the range could not deliver (failed request): ask for it alone so the screen never hangs on a skeleton.
      if (live && strip.includes(dateRef.current)) basketDay(salonId, dateRef.current, items).then((sl) => live && setByDate((m) => (m[dateRef.current] ? m : { ...m, [dateRef.current]: sl })));
    });
    return () => { live = false; };
  }, [ready, salonId, itemsKey]); // eslint-disable-line react-hooks/exhaustive-deps
  // A date picked from the calendar outside the strip: one cached request, shared with any other caller.
  useEffect(() => {
    if (!ready || !items.length || strip.includes(date)) return;
    let live = true;
    const hit = cachedDay(salonId, items, date);
    if (hit) { setByDate((m) => ({ ...m, [date]: hit })); return; }
    basketDay(salonId, date, items).then((sl) => live && setByDate((m) => ({ ...m, [date]: sl })));
    return () => { live = false; };
  }, [ready, salonId, date, itemsKey]); // eslint-disable-line react-hooks/exhaustive-deps
  const slots: BasketSlot[] | null = byDate[date] ?? null;
  const hasSlots: Record<string, boolean> = useMemo(() => Object.fromEntries(Object.entries(byDate).map(([d, v]) => [d, v.length > 0])), [byDate]);

  const groups = useMemo(() => {
    const g: Record<string, BasketSlot[]> = { morning: [], day: [], evening: [] };
    (slots ?? []).forEach((s) => g[group(s.startTime)].push(s));
    return g;
  }, [slots]);
  const chosen = (slots ?? []).find((s) => s.startTime === bk.time) ?? null;
  // The date goes with the time: the basket's date is empty until a day is tapped (the strip only preselects today on screen).
  const pickTime = (s: BasketSlot) => bk.patch({ date, time: s.startTime, slot: s });
  const pickStaff = (sv: BookService, p: BookStaff | null) => bk.patch({ staffByService: { ...bk.staffByService, [sv.id]: p ? { id: p.id, name: p.name } : null }, time: null, slot: null });
  const pickDate = (iso: string) => bk.patch({ date: iso, time: null, slot: null });
  // Masters of the chosen chain (the picked ones, or the ones the slot assigned for "any").
  // Price of the chosen chain: the slot's items (a combo's steps grouped), their own price, else master override / list price.
  const chosenUnits = slotUnits(bk.salon, bk.services, chosen, bk.staffByService);
  const chosenTotal = chosenUnits.reduce((a, u) => a + (u.price ?? 0), 0);
  const chosenFrom = chosenUnits.some((u) => u.from);
  // Why a basket has no times at all (combo without steps, too many steps, online booking off).
  const codes = basketIssueCodes(salonId, items);
  const issueText = codes.includes('COMBO_NO_STEPS') ? 'Bu dəstin xidmətləri tapılmadı. Salonla əlaqə saxlayın.'
    : codes.includes('TOO_MANY_STEPS') ? 'Çox xidmət seçilib. Bir neçəsini çıxarıb yenidən cəhd edin.'
    : codes.includes('ONLINE_BOOKING_OFF') ? 'Bu xidmət üçün onlayn rezerv bağlıdır. Salonla əlaqə saxlayın.' : null;

  const renderGroup = (key: 'morning' | 'day' | 'evening', label: string) => groups[key].length === 0 ? null : (
    <View key={key}>
      <Text style={{ fontFamily: font.s, fontSize: 13, color: t.muted, marginTop: 16, marginBottom: 10 }}>{label}</Text>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
        {groups[key].map((s) => {
          const on = chosen != null && slotsKey(chosen) === slotsKey(s);
          return (
            <Pressable key={s.startTime} onPress={() => pickTime(s)} accessibilityRole="button" accessibilityState={{ selected: on }} accessibilityLabel={s.startTime}
              style={{ width: '23.5%', height: 44, borderRadius: 14, alignItems: 'center', justifyContent: 'center', backgroundColor: on ? t.violet : t.surface, borderWidth: on ? 0 : 1, borderColor: t.line }}>
              <Text style={{ fontFamily: font.b, fontSize: 15, color: on ? '#fff' : t.ink }}>{s.startTime}</Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );

  return (
    <View style={{ flex: 1, backgroundColor: t.canvas }}>
      <ScrollView contentContainerStyle={{ paddingTop: ins.top + 10, paddingHorizontal: 16, paddingBottom: ins.bottom + 110 }} showsVerticalScrollIndicator={false}>
        <BookNav title={tr('bkTimeAndStaff')} sub={`${bk.services.length} ${tr('bkServicesCount')} · ${fmtDur(mins)}`} />
        <Steps done={2} />
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 10 }}>
          <Text style={{ fontFamily: font.b, fontSize: 16, color: t.ink }}>{tr('bkWho')}</Text>
          <Pressable onPress={() => router.replace(`/book/${salonId}` as any)} accessibilityRole="button" style={{ minHeight: 44, justifyContent: 'center' }}>
            <Text style={{ fontFamily: font.b, fontSize: 13, color: t.vtext }}>Xidmətləri dəyiş</Text>
          </Pressable>
        </View>
        {bk.services.map((sv) => {
          const pick = bk.staffByService[sv.id] ?? null; const list = staffFor(sv);
          if (sv.combo) {
            return (
              <View key={sv.id} style={{ marginBottom: 14 }}>
                <Text numberOfLines={2} style={{ fontFamily: font.s, fontSize: 13, color: t.muted, marginBottom: 6 }}>{`${sv.name} · ${fmtDur(sv.durationMinutes)}`}</Text>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, padding: 12, borderRadius: 16, backgroundColor: t.vsoft }}>
                  <Icon name="spark" size={20} color={t.violet} />
                  <Text style={{ flex: 1, fontFamily: font.b, fontSize: 13.5, color: t.ink }}>Ustanı sistem seçir</Text>
                </View>
              </View>
            );
          }
          return (
            <View key={sv.id} style={{ marginBottom: multi ? 14 : 0 }}>
              {multi && (
                <Text numberOfLines={1} style={{ fontFamily: font.s, fontSize: 13, color: t.muted, marginBottom: 4 }}>{`${sv.name} · ${fmtDur(sv.durationMinutes)}`}</Text>
              )}
              <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginHorizontal: -16 }} contentContainerStyle={{ paddingHorizontal: 16, gap: 10, paddingVertical: 4 }}>
                <Pressable onPress={() => pickStaff(sv, null)} accessibilityRole="button" accessibilityLabel={`${sv.name}: ${tr('bkAnyStaff')}`} accessibilityState={{ selected: pick == null }} style={{ width: 66, alignItems: 'center' }}>
                  <View style={{ width: multi ? 52 : 62, height: multi ? 52 : 62, borderRadius: 31, backgroundColor: t.vsoft, alignItems: 'center', justifyContent: 'center', marginBottom: 6, borderWidth: pick == null ? 2 : 0, borderColor: t.violet }}>
                    <Icon name="spark" size={multi ? 20 : 24} color={t.violet} />
                  </View>
                  <Text style={{ fontFamily: font.b, fontSize: 12.5, color: t.ink }}>{tr('bkAnyStaff')}</Text>
                  {!multi && <Text style={{ fontFamily: font.s, fontSize: 11, color: t.muted }}>{tr('bkFastest')}</Text>}
                </Pressable>
                {list.map((p) => {
                  const on = pick?.id === p.id;
                  return (
                    <Pressable key={p.id} onPress={() => pickStaff(sv, p)} accessibilityRole="button" accessibilityLabel={`${sv.name}: ${p.name}`} accessibilityState={{ selected: on }} style={{ width: 66, alignItems: 'center' }}>
                      <Ring uri={p.avatarUrl} name={p.name} size={multi ? 52 : 62} seen={!on} />
                      <Text numberOfLines={1} style={{ fontFamily: font.b, fontSize: 12.5, color: t.ink, marginTop: 6 }}>{p.name.split(' ')[0]}</Text>
                      {!multi && p.rating != null && <View style={{ flexDirection: 'row', alignItems: 'center', gap: 2 }}><Icon name="star" size={11} color={t.star} filled /><Text style={{ fontFamily: font.s, fontSize: 11, color: t.muted }}>{String(p.rating).replace('.', ',')}</Text></View>}
                    </Pressable>
                  );
                })}
              </ScrollView>
            </View>
          );
        })}

        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: 28, marginBottom: 12 }}>
          <Text style={{ fontFamily: font.b, fontSize: 16, color: t.ink }}>{tr('bkWhichDay')}</Text>
          <Pressable onPress={() => setCal(true)} accessibilityRole="button" accessibilityLabel={tr('bkPickDay')} style={{ minHeight: 44, justifyContent: 'center' }}>
            <Text style={{ fontFamily: font.s, fontSize: 13, color: t.muted }}>{monthName(parseIso(date))}</Text>
          </Pressable>
        </View>
        <View style={{ flexDirection: 'row', gap: 7 }}>
          {strip.map((iso) => {
            const on = iso === date; const d = parseIso(iso);
            return (
              <Pressable key={iso} onPress={() => pickDate(iso)} accessibilityRole="button" accessibilityLabel={dayLong(iso)} accessibilityState={{ selected: on }}
                style={{ flex: 1, height: 70, borderRadius: 18, alignItems: 'center', justifyContent: 'center', backgroundColor: on ? t.vsoft : t.surface, borderWidth: on ? 2 : 1, borderColor: on ? t.violet : t.line }}>
                <Text style={{ fontFamily: font.s, fontSize: 11.5, color: on ? t.vtext : t.muted }}>{dayShort(iso)}</Text>
                <Text style={{ fontFamily: font.x, fontSize: 18, color: hasSlots[iso] === false ? '#9a93ad' : t.ink, lineHeight: 22 }}>{d.getDate()}</Text>
                {hasSlots[iso] !== undefined && <View style={{ width: 5, height: 5, borderRadius: 3, marginTop: 4, backgroundColor: on ? t.violet : hasSlots[iso] ? t.ok : '#c9c3d6' }} />}
              </Pressable>
            );
          })}
        </View>

        {!ready || slots === null ? (
          <View accessibilityLabel={tr('bkLoading')} style={{ marginTop: 14, gap: 8 }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 4 }}>
              <ActivityIndicator size="small" color={t.violet} />
              <Text style={{ fontFamily: font.s, fontSize: 13, color: t.muted }}>{tr('bkLoading')}</Text>
            </View>
            {[0, 1, 2].map((r) => (
              <View key={r} style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: r ? 6 : 0 }}>
                {[0, 1, 2, 3].map((c) => <View key={c} style={{ width: '23.5%', height: 44, borderRadius: 14, backgroundColor: t.fill, opacity: 0.7 }} />)}
              </View>
            ))}
          </View>
        ) : slots.length === 0 ? (
          <Text style={{ fontFamily: font.s, fontSize: 14, color: t.muted, marginTop: 20 }}>{issueText ?? tr('bkNoSlots')}</Text>
        ) : (
          <>
            <Text style={{ fontFamily: font.b, fontSize: 16, color: t.ink, marginTop: 28 }}>{tr('bkWhichTime')}</Text>
            {renderGroup('morning', tr('bkMorning'))}
            {renderGroup('day', tr('bkDay'))}
            {renderGroup('evening', tr('bkEvening'))}
          </>
        )}
      </ScrollView>

      {/* The one dark element on this step: summary + CTA only (same pill as the services step). */}
      <View style={{ position: 'absolute', left: 12, right: 12, bottom: ins.bottom + 12, height: 70, borderRadius: 24, backgroundColor: t.surface, borderWidth: 1, borderColor: t.line, flexDirection: 'row', alignItems: 'center', paddingLeft: 16, paddingRight: 8, gap: 12 }}>
        <View style={{ flex: 1 }}>
          <Text numberOfLines={1} style={{ fontFamily: font.b, fontSize: 15, color: t.ink }}>{chosen ? `${dateLabel(date)}, ${chosen.startTime}` : dateLabel(date)}</Text>
          <Text numberOfLines={1} style={{ fontFamily: font.s, fontSize: 12.5, color: t.muted, marginTop: 2 }}>{chosen ? fmtPrice(chosenTotal, chosenFrom) : tr('bkPickTime')}</Text>
        </View>
        <Button label={tr('bkContinue')} disabled={!chosen} onPress={() => router.push(`/book/${salonId}/confirm` as any)} style={{ height: 52, paddingHorizontal: 20 }} />
      </View>

      <CalendarSheet open={cal} value={date} onPick={pickDate} onClose={() => setCal(false)} />
    </View>
  );
}
