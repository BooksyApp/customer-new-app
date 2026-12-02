import React, { useEffect, useState } from 'react';
import { ScrollView, TextInput, View } from 'react-native';
import { Pressable } from '@/components/Pressable';
import { Text } from '@/components/Text';
import { router, useLocalSearchParams } from 'expo-router';
import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTheme } from '@/theme/ThemeContext';
import { useI18n } from '@/i18n';
import { BottomSheet } from '@/components/BottomSheet';
import { Icon } from '@/components/Icon';
import { AuthForm } from '@/components/AuthForm';
import { Button, Photo, Ring } from '@/components/ui';
import { BookNav, Steps, addMin, dateLabel, fill, fmtDur, fmtPrice, fmtTotal } from '@/components/booking-ui';
import { ApiError, basketSlots, bookingErrorText, clearSlotCache, createBooking, listBookings, slotUnits, type BasketSlot } from '@/lib/api-booking';
import { noteBookingCreated } from '@/lib/rate';
import { useBooking } from '@/lib/booking-state';
import { getSession, onSession } from '@/lib/session';
import { font } from '@/theme/tokens';

/** F08 (sign-in inside the booking), F09 (ticket) and F21 (time taken meanwhile). */
// F08 copy (AZ, as in the frame). Not in i18n yet.
const FORM_HEAD = 'Rezervi tamamlamaq üçün hesabınıza daxil olun';
const FORM_INTRO = 'Seçiminiz yadda qalır: daxil olduqdan və ya hesab yaratdıqdan sonra elə bu addıma qayıdırsınız.';
const FORM_SAVED = 'Yadda saxlandı';
const FORM_CANCEL = 'Rezervi və ya vaxtı sonradan «Rezervlərim» bölməsindən dəyişə və ya ləğv edə bilərsiniz.';
const FORM_LEGAL = 'Davam etməklə İstifadə şərtləri və Məxfilik siyasəti ilə razılaşırsınız.';
const FORM_LEGAL_BAR = 'Rezerv etməklə İstifadə şərtləri və Məxfilik siyasəti ilə razılaşırsınız.';
export default function Confirm() {
  const { salonId = '' } = useLocalSearchParams<{ salonId: string }>();
  const { t } = useTheme(); const { t: tr, lang } = useI18n(); const ins = useSafeAreaInsets();
  const bk = useBooking();
  const [sess, setSess] = useState(getSession());
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [held, setHeld] = useState<BasketSlot[] | null>(null);
  const [heldPick, setHeldPick] = useState<string | null>(null);
  const [barH, setBarH] = useState(150);
  // Required questions left empty on the last submit: `${serviceId}|${question}`.
  const [missing, setMissing] = useState<Record<string, boolean>>({});

  useEffect(() => onSession(setSess), []);
  useEffect(() => {
    if (!bk.services.length) router.replace(`/book/${salonId}` as any);
    else if (!bk.time) router.replace(`/book/${salonId}/time` as any);
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const slot = bk.slot;
  const start = bk.time ?? '';
  const toMin = (hm: string) => Number(hm.slice(0, 2)) * 60 + Number(hm.slice(3, 5));
  // The visit's length is the slot's (masters' own durations, back to back or together), not the sum of list durations.
  const mins = slot?.endTime && slot.startTime ? toMin(slot.endTime) - toMin(slot.startTime) : bk.services.reduce((a, s) => a + s.durationMinutes, 0);
  const end = slot?.endTime || addMin(start, mins);
  // The basket as the slot lays it out: ordinary services one by one, a combo as one heading with its steps (each with its own master and time).
  const units = slotUnits(bk.salon, bk.services, slot, bk.staffByService, start);
  const price = units.reduce((a, u) => a + (u.price ?? 0), 0);
  const anyFrom = units.some((u) => u.from);
  const cur = bk.salon?.currency;
  const totalTxt = fmtTotal(units, lang, cur).text;
  const cancelH = bk.salon?.cancellationWindowHours ?? 0;
  const answerOf = (sid: string, q: string) => bk.answers[sid]?.[q] ?? '';
  const setAnswer = (sid: string, q: string, v: string) => {
    bk.patch({ answers: { ...bk.answers, [sid]: { ...(bk.answers[sid] ?? {}), [q]: v } } });
    if (missing[`${sid}|${q}`]) setMissing((m) => ({ ...m, [`${sid}|${q}`]: false }));
  };
  // "any" items go with the master the slot assigned (so the booking is the slot shown), flagged as the system's choice.
  // A combo goes as one item with no master (the server plans its steps); the others carry the master of the slot.
  const stepOf = (id: string) => units.filter((u) => !u.combo).flatMap((u) => u.steps).find((x) => x.serviceId === id);
  // Cart items go in the slot's running order (the server planned the chain in that order); without a slot, as ticked.
  const combosOf = bk.services.filter((x) => x.combo); let nthCombo = 0;
  const ordered = slot ? units.map((u) => (u.combo ? combosOf[nthCombo++] : bk.services.find((x) => x.id === u.steps[0]?.serviceId))).filter((x): x is typeof bk.services[number] => !!x) : bk.services;
  const items = (ordered.length === bk.services.length ? ordered : bk.services).map((sv) => ({
    serviceId: sv.id, staffId: sv.combo ? null : stepOf(sv.id)?.staffId ?? bk.staffByService[sv.id]?.id ?? null, auto: !sv.combo && !bk.staffByService[sv.id],
    answers: (sv.questions ?? []).map((q) => ({ question: q.text, answer: answerOf(sv.id, q.text).trim() })).filter((a) => a.answer),
  }));
  const crew = Array.from(new Set(units.flatMap((u) => u.steps.map((x) => x.staff)).filter(Boolean) as string[]));
  const crewText = crew.join(', ');

  const submit = async () => {
    if (busy) return;
    // Never a silent no-op: a missing piece sends the customer back to where it is chosen.
    if (!sess) { setErr('Rezerv üçün hesabınıza daxil olun.'); return; }
    if (!bk.date || !bk.time) { router.replace(`/book/${salonId}/time` as any); return; }
    // A required question left empty stops the submit here, with the message under that question.
    const gaps: Record<string, boolean> = {};
    bk.services.forEach((sv) => (sv.questions ?? []).forEach((q) => { if (q.required && !answerOf(sv.id, q.text).trim()) gaps[`${sv.id}|${q.text}`] = true; }));
    setMissing(gaps);
    if (Object.keys(gaps).length) { setErr('Məcburi suallara cavab verin.'); return; }
    setBusy(true); setErr(null);
    try {
      clearSlotCache();
      const res = await createBooking(sess.token, { salonId, date: bk.date, time: bk.time, items, notes: note.trim() || undefined });
      void noteBookingCreated();
      // PENDING = the salon still has to confirm. Read it from the response, else from the list right after.
      const isPending = (x?: string) => String(x ?? '').toUpperCase() === 'PENDING';
      let status = res.items?.some((i) => isPending(i.status)) ? 'PENDING' : String(res.items?.[0]?.status ?? res.status ?? '');
      if (!status) {
        try { const mine = (await listBookings(sess.token)).filter((r) => r.visitId === res.visitId); status = mine.some((r) => isPending(r.status)) ? 'PENDING' : (mine[0]?.status ?? ''); } catch { /* unknown: treated as confirmed */ }
      }
      router.replace({ pathname: '/book/success', params: { status, from: anyFrom ? '1' : '', salon: bk.salon?.name ?? '', date: bk.date, time: bk.time, staff: crewText, total: String(price), services: bk.services.map((x) => x.name).join(' · '), lines: JSON.stringify(units.flatMap((u) => u.steps.map((x) => ({ n: x.name, w: x.staff, a: x.from, b: x.to, ...(u.combo ? { c: u.title } : {}) })))) } } as any);
    } catch (e) {
      if (e instanceof ApiError && (e.status === 409 || e.status === 422) && bk.date) {
        clearSlotCache(); setHeldPick(null);
        setHeld(await basketSlots(salonId, bk.date, bk.services.map((s) => ({ serviceId: s.id, staffId: bk.staffByService[s.id]?.id ?? null }))));
      } else setErr(bookingErrorText(e, tr('error')));
    } finally { setBusy(false); }
  };

  const others = (held ?? []).filter((s) => s.startTime > start).slice(0, 3);
  const sel = heldPick ?? others[0]?.startTime ?? null;

  return (
    <View style={{ flex: 1, backgroundColor: t.canvas }}>
      <ScrollView contentContainerStyle={{ paddingTop: ins.top + 10, paddingHorizontal: 16, paddingBottom: barH + 20 }} showsVerticalScrollIndicator={false}>
        <BookNav title={tr('bkConfirmTitle')} sub={tr('bkLastStep')} />
        <Steps done={3} />
        <View style={{ backgroundColor: t.surface, borderRadius: 28, overflow: 'hidden', borderWidth: 1, borderColor: t.line }}>
          <LinearGradient colors={['#e6deff', '#fff7f3', '#ffe0e7']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={{ padding: 16, paddingHorizontal: 18, flexDirection: 'row', gap: 12, alignItems: 'center' }}>
            <Photo uri={bk.salon?.logoUrl ?? bk.salon?.coverUrl} name={bk.salon?.name ?? ''} w={92} style={{ width: 46, height: 46, borderRadius: 23, borderWidth: 2, borderColor: '#fff', flexShrink: 0 }} />
            <View style={{ flex: 1, minWidth: 0 }}>
              <Text numberOfLines={2} style={{ fontFamily: font.b, fontSize: 16, color: t.ink }}>{bk.salon?.name ?? ''}</Text>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4, marginTop: 2 }}>
                {bk.salon?.rating != null && <Icon name="star" size={13} color={t.muted} filled />}
                <Text numberOfLines={1} style={{ flex: 1, minWidth: 0, fontFamily: font.s, fontSize: 12.5, color: t.muted }}>{[bk.salon?.rating != null ? String(bk.salon.rating).replace('.', ',') : null, bk.salon?.address].filter(Boolean).join(' · ')}</Text>
              </View>
            </View>
          </LinearGradient>
          <View style={{ flexDirection: 'row', gap: 12, paddingHorizontal: 18, paddingTop: 16, paddingBottom: 6 }}>
            <View style={{ flex: 1 }}>
              <Text style={{ fontFamily: font.s, fontSize: 11.5, color: t.muted, textTransform: 'uppercase', letterSpacing: 0.6 }}>{tr('bkDate')}</Text>
              <Text style={{ fontFamily: font.b, fontSize: 18, color: t.ink, letterSpacing: -0.3 }}>{bk.date ? dateLabel(bk.date) : ''}</Text>
            </View>
            <View style={{ flex: 1 }}>
              <Text style={{ fontFamily: font.s, fontSize: 11.5, color: t.muted, textTransform: 'uppercase', letterSpacing: 0.6 }}>{tr('bkTime')}</Text>
              <Text style={{ fontFamily: font.b, fontSize: 18, color: t.ink, letterSpacing: -0.3 }}>{`${start}–${end}`}</Text>
            </View>
          </View>
          <View style={{ height: 22, marginVertical: 4 }}>
            <View style={{ position: 'absolute', left: 18, right: 18, top: '50%', borderTopWidth: 2, borderTopColor: '#e5e0ee', borderStyle: 'dashed' }} />
            <View style={{ position: 'absolute', top: 0, left: -11, width: 22, height: 22, borderRadius: 11, backgroundColor: t.canvas }} />
            <View style={{ position: 'absolute', top: 0, right: -11, width: 22, height: 22, borderRadius: 11, backgroundColor: t.canvas }} />
          </View>
          <View style={{ paddingHorizontal: 18, paddingVertical: 4 }}>
            {units.map((u) => (
              <View key={u.key} style={{ paddingVertical: 6 }}>
                <View style={{ flexDirection: 'row', justifyContent: 'space-between', gap: 12 }}>
                  <View style={{ flex: 1, minWidth: 0 }}>
                    <Text numberOfLines={2} style={{ fontFamily: font.b, fontSize: 14.5, color: t.ink }}>{u.title}</Text>
                    {!u.combo && u.steps[0] ? <Text numberOfLines={1} style={{ fontFamily: font.s, fontSize: 12.5, color: t.muted, marginTop: 1 }}>{[u.steps[0].staff ?? tr('bkAnyStaff'), u.steps[0].from ? (u.steps[0].to ? `${u.steps[0].from}–${u.steps[0].to}` : u.steps[0].from) : null].filter(Boolean).join(' · ')}</Text> : null}
                  </View>
                  <Text style={{ fontFamily: font.s, fontSize: 14, color: t.ink, flexShrink: 0 }}>{fmtPrice(u.price, u.priceType ?? u.from, u.priceMax, lang, cur)}</Text>
                </View>
                {u.combo && u.steps.map((x, i) => (
                  <Text key={i} numberOfLines={2} style={{ fontFamily: font.s, fontSize: 12.5, color: t.muted, marginTop: 2, paddingLeft: 10 }}>{[x.name, x.staff, x.from ? (x.to ? `${x.from}–${x.to}` : x.from) : null].filter(Boolean).join(' · ')}</Text>
                ))}
              </View>
            ))}
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', borderTopWidth: 1, borderTopColor: t.line, marginTop: 6, paddingTop: 10, paddingBottom: 6 }}>
              <Text style={{ fontFamily: font.b, fontSize: 18, color: t.ink }}>{tr('bkTotal')}</Text>
              <Text style={{ fontFamily: font.b, fontSize: 18, color: t.ink }}>{totalTxt}</Text>
            </View>
          </View>
          {slot?.reordered ? <Text style={{ fontFamily: font.s, fontSize: 12.5, lineHeight: 17, color: t.muted, paddingHorizontal: 18, paddingTop: 6 }}>Xidmətlərin ardıcıllığı boş vaxta görə dəyişdirildi</Text> : null}
          <View style={{ flexDirection: 'row', gap: 10, alignItems: 'center', margin: 8, marginHorizontal: 18, marginBottom: 18, padding: 12, borderRadius: 16, backgroundColor: t.oksoft }}>
            <Icon name="wallet" size={20} color={t.ok} />
            <Text style={{ flex: 1, fontFamily: font.s, fontSize: 13, lineHeight: 18, color: t.ok }}>{tr('bkPayAtSalon')}</Text>
          </View>
        </View>
        {bk.services.filter((sv) => sv.questions?.length).map((sv) => (
          <View key={sv.id} style={{ marginTop: 14, gap: 12, padding: 16, borderRadius: 20, backgroundColor: t.surface, borderWidth: 1, borderColor: t.line }}>
            <Text numberOfLines={2} style={{ fontFamily: font.b, fontSize: 14.5, color: t.ink }}>{sv.name}</Text>
            {sv.questions!.map((q) => {
              const bad = !!missing[`${sv.id}|${q.text}`];
              return (
                <View key={q.text} style={{ gap: 6 }}>
                  <Text style={{ fontFamily: font.s, fontSize: 13.5, lineHeight: 19, color: t.ink }}>
                    {q.text}{q.required ? <Text style={{ color: t.gink }}>{' *'}</Text> : <Text style={{ color: t.muted }}>{' (istəyə görə)'}</Text>}
                  </Text>
                  <TextInput value={answerOf(sv.id, q.text)} onChangeText={(v) => setAnswer(sv.id, q.text, v)} multiline maxLength={1000} accessibilityLabel={q.text}
                    style={{ minHeight: 48, borderRadius: 14, backgroundColor: t.canvas, borderWidth: bad ? 1.5 : 1, borderColor: bad ? t.gink : t.line, paddingHorizontal: 14, paddingVertical: 12, fontFamily: font.s, fontSize: 14, color: t.ink, textAlignVertical: 'top' }} />
                  {bad ? <Text accessibilityRole="alert" style={{ fontFamily: font.s, fontSize: 12.5, color: t.gink }}>Bu sual məcburidir.</Text> : null}
                </View>
              );
            })}
          </View>
        ))}
        <TextInput value={note} onChangeText={setNote} placeholder={tr('bkNote')} placeholderTextColor={t.muted} accessibilityLabel={tr('bkNote')} multiline
          style={{ marginTop: 14, minHeight: 50, borderRadius: 16, backgroundColor: t.surface, borderWidth: 1, borderColor: t.line, paddingHorizontal: 16, paddingVertical: 14, fontFamily: font.s, fontSize: 14, color: t.ink }} />
        <View style={{ marginTop: 14, gap: 6, paddingHorizontal: 4 }}>
          {!!sess && <Text numberOfLines={1} style={{ fontFamily: font.s, fontSize: 13, lineHeight: 18, color: t.muted }}>{`${sess.name} · ${sess.email}`}</Text>}
          <Text style={{ fontFamily: font.s, fontSize: 12.5, lineHeight: 18, color: t.muted }}>{`Ümumi müddət: ${fmtDur(mins)}`}</Text>
          {cancelH > 0 ? <Text style={{ fontFamily: font.b, fontSize: 12.5, lineHeight: 18, color: t.muted }}>{`Pulsuz ləğv: görüşə ${cancelH} saat qalana qədər`}</Text> : null}
          <Text style={{ fontFamily: font.s, fontSize: 12.5, lineHeight: 18, color: t.muted }}>{FORM_CANCEL}</Text>
        </View>
      </ScrollView>

      <View onLayout={(e) => setBarH(e.nativeEvent.layout.height)} style={{ position: 'absolute', left: 0, right: 0, bottom: 0, paddingTop: 12, paddingHorizontal: 16, paddingBottom: Math.max(ins.bottom, 12) + 8, backgroundColor: t.surface, borderTopWidth: 1, borderTopColor: t.line }}>
        {err ? <Text accessibilityRole="alert" style={{ fontFamily: font.s, fontSize: 13, lineHeight: 18, color: t.gink, marginBottom: 8 }}>{err}</Text> : null}
        <Button label={tr('bkBook')} onPress={submit} disabled={busy} style={{ width: '100%' }} />
        <Text style={{ fontFamily: font.s, fontSize: 11.5, lineHeight: 16, color: t.muted, textAlign: 'center', marginTop: 10 }}>{FORM_LEGAL_BAR}</Text>
      </View>

      <BottomSheet open={!sess} onClose={() => router.back()} contentStyle={{ paddingHorizontal: 20, paddingBottom: ins.bottom + 28, gap: 12 }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, padding: 10, borderRadius: 20, backgroundColor: '#f6f2ff' }}>
              <Ring uri={null} name={crew[0] ?? bk.salon?.name ?? ''} size={52} />
              <View style={{ flex: 1, minWidth: 0 }}>
                <Text style={{ fontFamily: font.b, fontSize: 14, color: t.ink }}>{`${bk.services.map((x) => x.name).join(' + ')} · ${totalTxt}`}</Text>
                <Text style={{ fontFamily: font.s, fontSize: 12, lineHeight: 17, color: t.muted }}>{`${crewText || tr('bkAnyStaff')} · ${bk.date ? dateLabel(bk.date) : ''}, ${start}`}</Text>
              </View>
              <View style={{ position: 'absolute', top: -11, right: 12, height: 24, paddingHorizontal: 10, borderRadius: 999, backgroundColor: '#1f9d5c', flexDirection: 'row', alignItems: 'center', gap: 4 }}>
                <Icon name="check" size={12} color="#fff" />
                <Text style={{ fontFamily: font.b, fontSize: 11.5, color: '#fff' }}>{FORM_SAVED}</Text>
              </View>
            </View>
            <Text style={{ fontFamily: font.x, fontSize: 24, letterSpacing: -0.6, color: t.ink }}>{FORM_HEAD}</Text>
            <AuthForm mode="signin" variant="sheet" intro={FORM_INTRO} onAuthed={() => {}} onGuest={() => router.back()} />
            <Text style={{ fontFamily: font.s, fontSize: 11.5, color: t.muted, textAlign: 'center', marginTop: 2 }}>{FORM_LEGAL}</Text>
      </BottomSheet>

      {held && (
        <View style={{ position: 'absolute', left: 0, right: 0, bottom: 0, top: 0, backgroundColor: 'rgba(20,14,36,.55)', justifyContent: 'flex-end' }}>
          <View style={{ backgroundColor: t.canvas, borderTopLeftRadius: 32, borderTopRightRadius: 32, paddingHorizontal: 20, paddingTop: 10, paddingBottom: ins.bottom + 28 }}>
            <View style={{ width: 40, height: 5, borderRadius: 3, backgroundColor: t.line, alignSelf: 'center', marginBottom: 16 }} />
            <View style={{ width: 84, height: 84, borderRadius: 42, alignSelf: 'center', alignItems: 'center', justifyContent: 'center', backgroundColor: t.vsoft }}>
              <Icon name="clock" size={38} color={t.vtext} />
            </View>
            <Text style={{ fontFamily: font.x, fontSize: 24, color: t.ink, textAlign: 'center', marginTop: 14 }}>{fill(tr('bkHeldTitle'), { t: start })}</Text>
            <Text style={{ fontFamily: font.s, fontSize: 14.5, lineHeight: 20, color: t.muted, textAlign: 'center', marginTop: 8 }}>{tr('bkHeldText')}</Text>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, padding: 10, borderRadius: 16, backgroundColor: t.surface, marginTop: 16 }}>
              <Ring uri={null} name={crew[0] ?? bk.salon?.name ?? ''} size={52} />
              <View style={{ flex: 1, minWidth: 0 }}>
                <Text style={{ fontFamily: font.b, fontSize: 14, color: t.ink }}>{`${bk.services.map((x) => x.name).join(' + ')} · ${totalTxt}`}</Text>
                <Text style={{ fontFamily: font.s, fontSize: 12, lineHeight: 17, color: t.muted }}>{`${crewText || tr('bkAnyStaff')} · ${bk.date ? dateLabel(bk.date) : ''}`}</Text>
              </View>
              <View style={{ position: 'absolute', top: -11, right: 12, height: 24, paddingHorizontal: 10, borderRadius: 999, backgroundColor: '#1f9d5c', flexDirection: 'row', alignItems: 'center', gap: 4 }}>
                <Icon name="check" size={12} color="#fff" />
                <Text style={{ fontFamily: font.b, fontSize: 11.5, color: '#fff' }}>{FORM_SAVED}</Text>
              </View>
            </View>
            {others.length > 0 && (
              <>
                <Text style={{ fontFamily: font.b, fontSize: 13, color: t.muted, marginTop: 16 }}>{tr('bkNearestFree')}</Text>
                <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 8 }}>
                  {others.map((s) => {
                    const on = s.startTime === sel;
                    return (
                      <Pressable key={s.startTime} onPress={() => setHeldPick(s.startTime)} accessibilityRole="button" accessibilityState={{ selected: on }}
                        style={{ width: '31.5%', height: 44, alignItems: 'center', justifyContent: 'center', borderRadius: 999, backgroundColor: on ? t.violet : t.surface, borderWidth: on ? 0 : 1, borderColor: t.line }}>
                        <Text style={{ fontFamily: font.b, fontSize: 15, color: on ? '#fff' : t.ink }}>{s.startTime}</Text>
                      </Pressable>
                    );
                  })}
                </View>
              </>
            )}
            <View style={{ marginTop: 14, gap: 10 }}>
              {sel && <Button label={fill(tr('bkHeldCta'), { t: sel })} onPress={() => { bk.patch({ time: sel, slot: (held ?? []).find((x) => x.startTime === sel) ?? null }); setHeld(null); }} style={{ width: '100%' }} />}
              <Button kind="outline" label={tr('bkOtherDay')} onPress={() => router.replace(`/book/${salonId}/time` as any)} style={{ width: '100%' }} />
            </View>
          </View>
        </View>
      )}
    </View>
  );
}
