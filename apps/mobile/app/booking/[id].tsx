import React, { useEffect, useState } from 'react';
import { useLive } from '@/lib/live';
import { Linking, ScrollView, Share, Switch, TextInput, View } from 'react-native';
import { Pressable } from '@/components/Pressable';
import { Text } from '@/components/Text';
import { LinearGradient } from 'expo-linear-gradient';
import { router, useLocalSearchParams } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTheme } from '@/theme/ThemeContext';
import { useI18n } from '@/i18n';
import { BottomSheet } from '@/components/BottomSheet';
import { Icon } from '@/components/Icon';
import { Button, Photo, Ring, Skeleton } from '@/components/ui';
import { BackCircle, dateLabel, dayShort, fill, fmtDur, fmtPrice, isoDate, monthName, parseIso } from '@/components/booking-ui';
import { ApiError, basketSlots, bookingErrorText, bookingStatusTag, cancelBooking, cancelVisit, isClosedStatus, mergeVisit, lateBooking, cachedBookings, listBookings, rescheduleBooking, rescheduleVisit, packageTitle, salonProfile, submitReview, type BasketSlot, type Booking } from '@/lib/api-booking';
import { getSession, onSession } from '@/lib/session';
import { openSalonChat } from '@/lib/chat-link';
import { font } from '@/theme/tokens';

const LATE_OPTIONS = [5, 10, 15];
const dayList = () => Array.from({ length: 14 }, (_, i) => { const d = new Date(); d.setDate(d.getDate() + i); return isoDate(d); });
const toMin = (hm: string) => { const [h, m] = hm.split(':').map(Number); return h * 60 + m; };

/** F26: booking detail. F29 ("Gecikirəm") is the late sheet, opened from here or from the meeting-day card. */
export default function BookingDetail() {
  const { id = '', sheet } = useLocalSearchParams<{ id: string; sheet?: string }>();
  const { t } = useTheme(); const { t: tr, lang } = useI18n(); const ins = useSafeAreaInsets();
  const [sess, setSess] = useState(getSession());
  const [b, setB] = useState<Booking | null | 'error'>(null);
  const [late, setLate] = useState(sheet === 'late');
  const [resch, setResch] = useState(false);
  const [cancelSheet, setCancelSheet] = useState(sheet === 'cancel');
  const [review, setReview] = useState(sheet === 'review');
  const [reviewed, setReviewed] = useState(false);
  useEffect(() => onSession(setSess), []);
  const [attempt, setAttempt] = useState(0);
  const [sibs, setSibs] = useState<Booking[]>([]);
  const [combo, setCombo] = useState<string | null>(null);
  const packageId = b && b !== 'error' ? (sibs.length ? mergeVisit([b, ...sibs]).packageId : b.packageId) : null; const packageSalon = b && b !== 'error' ? b.salonId : '';
  useEffect(() => { let live = true; setCombo(null); packageTitle(packageSalon, packageId).then((n) => { if (live) setCombo(n); }); return () => { live = false; }; }, [packageSalon, packageId]);
  useEffect(() => {
    if (!sess?.token) return;
    let live = true;
    // Open at once from the list the Bookings tab already loaded, then refresh in the background; only fail when there is nothing to show.
    const hit = cachedBookings().find((r) => r.id === id);
    if (hit) setB(hit); else setB(null);
    const sibsOf = (rows: Booking[], me?: Booking) => (me?.visitId ? rows.filter((r) => r.visitId === me.visitId && r.id !== me.id) : []);
    if (hit) setSibs(sibsOf(cachedBookings(), hit));
    listBookings(sess.token).then((rows) => {
      if (!live) return;
      const me = rows.find((r) => r.id === id);
      if (me) { setB(me); setSibs(sibsOf(rows, me)); } else if (!hit) setB('error');
    }).catch(() => { if (live && !hit) setB('error'); });
    return () => { live = false; };
  }, [id, sess?.token, attempt]);
  // Quiet refresh (no cache flash): after a change made anywhere, a push, app foreground, and every 45 s while this screen is open,
  // so the salon confirming or moving the visit shows here without leaving the screen.
  useLive(['bookings'], () => {
    const tk = sess?.token; if (!tk) return;
    return listBookings(tk).then((rows) => {
      const me = rows.find((r) => r.id === id); if (!me) return;
      setB(me); setSibs(me.visitId ? rows.filter((r) => r.visitId === me.visitId && r.id !== me.id) : []);
    }).catch(() => {});
  }, { poll: 45_000 });

  if (!sess) {
    return (
      <View style={{ flex: 1, backgroundColor: t.canvas, paddingTop: ins.top + 10, paddingHorizontal: 16, gap: 14 }}>
        <BackCircle />
        <Text style={{ fontFamily: font.x, fontSize: 22, color: t.ink, marginTop: 20 }}>{tr('bkGuestTitle')}</Text>
        <Button label={tr('signIn')} onPress={() => router.push('/auth' as any)} style={{ width: '100%' }} />
      </View>
    );
  }
  if (b === null) {
    return <View style={{ flex: 1, backgroundColor: t.canvas, paddingTop: ins.top + 10, paddingHorizontal: 16 }}><Skeleton w="100%" h={300} r={0} /></View>;
  }
  if (b === 'error') {
    return (
      <View style={{ flex: 1, backgroundColor: t.canvas, paddingTop: ins.top + 10, paddingHorizontal: 16, gap: 14 }}>
        <BackCircle />
        <View style={{ alignItems: 'center', paddingVertical: 40 }}>
          <Text style={{ fontFamily: font.s, fontSize: 15, color: t.muted, textAlign: 'center' }}>{tr('error')}</Text>
          <Button label={tr('bkRetry')} onPress={() => { setB(null); setAttempt((n) => n + 1); }} style={{ marginTop: 16, paddingHorizontal: 28 }} />
        </View>
      </View>
    );
  }

  const today = isoDate(new Date());
  const isToday = b.date === today;
  // One visit reads as one booking: v is the merged card (first start - last end, all services, total, the worst live status).
  const v = sibs.length ? mergeVisit([b, ...sibs]) : b;
  const closed = isClosedStatus(v.status);
  const cancelled = closed;
  const completed = v.status.toUpperCase() === 'COMPLETED' || (!closed && b.date < today);
  // Only a booking that is still on (waiting for the salon, or confirmed) can be moved, cancelled or announced late.
  const live = !closed && !completed;
  const tag = bookingStatusTag(v);
  const tagIcon = tag.tone === 'wait' ? 'clock' : tag.tone === 'ok' ? 'check' : 'x';
  const tagBg = tag.tone === 'wait' ? t.vsoft : tag.tone === 'ok' ? t.oksoft : t.fill2;
  const tagFg = tag.tone === 'wait' ? t.vtext : tag.tone === 'ok' ? t.ok : t.muted;
  // The unfinished parts of this visit (this booking included): moving one means moving them all.
  const parts = [b, ...sibs].filter((x) => !isClosedStatus(x.status) && x.status.toUpperCase() !== 'COMPLETED').sort((x, y) => `${x.date}${x.time}`.localeCompare(`${y.date}${y.time}`));
  const visitParts = b.visitId && parts.length > 1 ? parts : null;
  const byWho = !/CANCEL/i.test(v.status) ? null : b.cancelledBy === 'SALON' ? 'Salon ləğv etdi' : b.cancelledBy === 'CUSTOMER' ? 'Siz ləğv etdiniz' : null;
  const late_ = (
    <LateSheet open={late} booking={b} onClose={() => setLate(false)} onReschedule={() => setResch(true)} onSent={(m) => setB({ ...b, lateMinutes: m })} token={sess.token} />
  );

  return (
    <View style={{ flex: 1, backgroundColor: t.canvas }}>
      <View style={{ position: 'absolute', left: 0, right: 0, top: 0, height: 260 }}>
        <Photo uri={b.coverUrl} name={b.salonName} w={390} style={{ flex: 1 }} />
        <LinearGradient colors={['rgba(0,0,0,.35)', 'rgba(0,0,0,0)']} locations={[0, 0.4]} style={{ position: 'absolute', left: 0, right: 0, top: 0, bottom: 0 }} />
      </View>
      <View style={{ position: 'absolute', top: ins.top + 6, left: 16, right: 16, flexDirection: 'row', justifyContent: 'space-between', zIndex: 2 }}>
        <BackCircle />
        <Pressable accessibilityRole="button" accessibilityLabel={tr('bkShare')} onPress={() => Share.share({ message: `${b.salonName} · ${dateLabel(b.date)} ${b.time}` }).catch(() => {})}
          style={{ width: 40, height: 40, borderRadius: 20, backgroundColor: t.surface, alignItems: 'center', justifyContent: 'center' }}>
          <Icon name="share" size={18} color={t.ink} />
        </Pressable>
      </View>

      <ScrollView style={{ flex: 1 }} contentContainerStyle={{ paddingTop: 228, paddingBottom: ins.bottom + 150 }} showsVerticalScrollIndicator={false}>
        <View style={{ backgroundColor: t.canvas, borderTopLeftRadius: 24, borderTopRightRadius: 24, paddingHorizontal: 16, paddingTop: 18, gap: 10 }}>
          <View style={{ alignSelf: 'flex-start', flexDirection: 'row', alignItems: 'center', gap: 5, height: 24, paddingHorizontal: 9, borderRadius: 999, backgroundColor: tagBg }}>
            <Icon name={tagIcon} size={13} color={tagFg} />
            <Text style={{ fontFamily: font.b, fontSize: 11.5, color: tagFg }}>{tag.label}</Text>
          </View>
          {byWho ? <Text style={{ fontFamily: font.s, fontSize: 13, color: t.muted }}>{byWho}</Text> : null}
          {closed && !!(v.parts?.find((p) => p.cancellationReason)?.cancellationReason ?? b.cancellationReason) && (
            <View style={{ padding: 12, borderRadius: 14, backgroundColor: t.fill2 }}>
              <Text style={{ fontFamily: font.b, fontSize: 12, color: t.muted, marginBottom: 2 }}>Səbəb</Text>
              <Text style={{ fontFamily: font.s, fontSize: 14, lineHeight: 20, color: t.ink }}>{v.parts?.find((p) => p.cancellationReason)?.cancellationReason ?? b.cancellationReason}</Text>
            </View>
          )}
          <Text numberOfLines={3} style={{ fontFamily: font.x, fontSize: 26, letterSpacing: -0.6, color: t.ink, lineHeight: 30 }}>{combo ?? v.serviceName}</Text>
          {combo && sibs.length === 0 ? <Text numberOfLines={2} style={{ fontFamily: font.s, fontSize: 13.5, color: t.ink }}>{b.serviceName}</Text> : null}
          <Text numberOfLines={3} style={{ fontFamily: font.s, fontSize: 13.5, color: t.muted }}>{[b.salonName, b.address].filter(Boolean).join(' · ')}</Text>
          <View style={{ flexDirection: 'row', gap: 12, marginTop: 4 }}>
            <View style={{ flex: 1 }}>
              <Text style={{ fontFamily: font.s, fontSize: 11.5, color: t.muted, textTransform: 'uppercase' }}>{tr('bkDate')}</Text>
              <Text style={{ fontFamily: font.b, fontSize: 16, color: t.ink }}>{dateLabel(b.date)}</Text>
            </View>
            <View style={{ flex: 1 }}>
              <Text style={{ fontFamily: font.s, fontSize: 11.5, color: t.muted, textTransform: 'uppercase' }}>{tr('bkTime')}</Text>
              <Text style={{ fontFamily: font.b, fontSize: 16, color: t.ink }}>{v.endTime ? `${v.time}–${v.endTime}` : v.time}</Text>
            </View>
          </View>
          {sibs.length === 0 && <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 6 }}>
            <Ring uri={null} name={b.staffName ?? b.salonName} size={40} />
            <View style={{ flex: 1, minWidth: 0 }}>
              <Text numberOfLines={1} style={{ fontFamily: font.b, fontSize: 14, color: t.ink }}>{b.staffName ?? tr('bkAnyStaff')}</Text>
              <Text style={{ fontFamily: font.s, fontSize: 12, color: t.muted }}>{tr('bkMaster')}</Text>
            </View>
          </View>}
          {sibs.length > 0 && (
            <View style={{ gap: 6, paddingTop: 4 }}>
              <Text style={{ fontFamily: font.s, fontSize: 11.5, color: t.muted, textTransform: 'uppercase' }}>{`Ziyarətin xidmətləri · ${v.parts?.length ?? sibs.length + 1}`}</Text>
              {(v.parts ?? []).map((x) => (
                <Pressable key={x.id} disabled={x.id === b.id} onPress={() => router.replace(`/booking/${x.id}` as any)} accessibilityRole="button" accessibilityLabel={x.serviceName}
                  style={{ flexDirection: 'row', alignItems: 'center', gap: 10, padding: 12, borderRadius: 16, backgroundColor: t.surface, borderWidth: x.id === b.id ? 1.5 : 1, borderColor: x.id === b.id ? t.violet : t.line, opacity: isClosedStatus(x.status) ? 0.55 : 1 }}>
                  <View style={{ flex: 1, minWidth: 0 }}>
                    <Text numberOfLines={1} style={{ fontFamily: font.b, fontSize: 14, color: t.ink }}>{x.serviceName}</Text>
                    <Text numberOfLines={1} style={{ fontFamily: font.s, fontSize: 12.5, color: t.muted }}>{[x.staffName, x.endTime ? `${x.time}–${x.endTime}` : x.time].filter(Boolean).join(' · ')}</Text>
                  </View>
                  {x.price != null && <Text style={{ fontFamily: font.s, fontSize: 13.5, color: t.ink }}>{fmtPrice(x.price, x.priceType, x.priceMax, lang, x.currency)}</Text>}
                </Pressable>
              ))}
            </View>
          )}
          {v.price != null && (
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', borderTopWidth: 1, borderTopColor: t.line, paddingTop: 12 }}>
              <Text style={{ fontFamily: font.b, fontSize: 16, color: t.ink }}>{tr('bkTotalAtSalon')}</Text>
              <Text style={{ fontFamily: font.b, fontSize: 16, color: t.ink }}>{fmtPrice(v.price, v.priceType, v.priceMax, lang, v.currency)}</Text>
            </View>
          )}
          {b.lateMinutes != null && <Text style={{ fontFamily: font.s, fontSize: 13, color: t.vtext }}>{fill(tr('bkLateSentNote'), { n: String(b.lateMinutes) })}</Text>}
          <View style={{ flexDirection: 'row', gap: 8, marginTop: 6 }}>
            <Button kind="soft" size="md" label={tr('bkRoute')} onPress={() => Linking.openURL(`https://maps.google.com/?q=${encodeURIComponent(b.address ?? b.salonName)}`).catch(() => {})} style={{ flex: 1 }} />
            {live && isToday && <Button kind="hot" size="md" label={tr('bkLate')} onPress={() => setLate(true)} style={{ flex: 1 }} />}
          </View>
          <Button kind="outline" size="md" label="Salona yaz" onPress={() => openSalonChat(b.salonId)} style={{ width: '100%' }} />
        </View>
      </ScrollView>

      {!closed && (
        <View style={{ position: 'absolute', left: 0, right: 0, bottom: 0, paddingTop: 12, paddingHorizontal: 16, paddingBottom: ins.bottom + 12, backgroundColor: t.surface, borderTopWidth: 1, borderTopColor: t.line, gap: 6 }}>
          {completed ? (
            <Button kind="hot" label={reviewed || v.reviewed ? tr('bkDone') : tr('bkReview')} disabled={reviewed || !!v.reviewed} onPress={() => setReview(true)} style={{ width: '100%' }} />
          ) : (
            <View style={{ flexDirection: 'row', gap: 10 }}>
              <Button kind="outline" label={tr('bkReschedule')} onPress={() => setResch(true)} style={{ flex: 1 }} />
              <Button kind="outline" label={tr('bkCancel')} onPress={() => setCancelSheet(true)} style={{ flex: 1 }} />
            </View>
          )}
        </View>
      )}
      {late_}
      <RescheduleSheet open={resch} booking={b} visitParts={visitParts} token={sess.token} onClose={() => setResch(false)} onDone={(d) => { setB({ ...b, ...d, status: b.status }); setResch(false); }} onVisitDone={() => { setResch(false); setAttempt((n) => n + 1); }} />
      <CancelSheet open={cancelSheet} booking={b} visitParts={visitParts} token={sess.token} onClose={() => setCancelSheet(false)} onReschedule={() => setResch(true)} onDone={() => { setB({ ...b, status: 'CANCELLED', cancelledBy: 'CUSTOMER' }); setCancelSheet(false); if (visitParts) setAttempt((n) => n + 1); }} />
      <ReviewSheet open={review} booking={b} token={sess.token} onClose={() => setReview(false)} onDone={() => { setReviewed(true); setReview(false); }} />
    </View>
  );
}

/** F29: tell the salon how late. Only on the booking's day (the server answers 409 otherwise). */
function LateSheet({ open, booking, onClose, onReschedule, onSent, token }: { open: boolean; booking: Booking; onClose: () => void; onReschedule: () => void; onSent: (m: number) => void; token: string }) {
  const { t } = useTheme(); const { t: tr, lang } = useI18n(); const ins = useSafeAreaInsets();
  const [pick, setPick] = useState(10);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [done, setDone] = useState(false);
  const [free, setFree] = useState<string | null>(null);
  useEffect(() => { if (open) { setDone(false); setErr(null); } }, [open]);
  useEffect(() => {
    if (!open || !booking.serviceId) { setFree(null); return; }
    let live = true;
    const now = new Date();
    const hm = now.toTimeString().slice(0, 5);
    basketSlots(booking.salonId, isoDate(now), [{ serviceId: booking.serviceId, staffId: booking.staffId ?? null }])
      .then((r) => { if (live) setFree(r.find((sl) => sl.startTime > hm)?.startTime ?? null); });
    return () => { live = false; };
  }, [open, booking.salonId, booking.serviceId, booking.staffId]);
  const send = async () => {
    setBusy(true); setErr(null);
    try { const r = await lateBooking(token, booking.id, pick); setDone(true); onSent(r.lateMinutes ?? pick); }
    catch (e) { setErr(e instanceof ApiError && e.status === 409 ? tr('bkLateOnlyToday') : tr('error')); }
    finally { setBusy(false); }
  };
  return (
    <BottomSheet open={open} onClose={onClose} radius={24} contentStyle={{ paddingHorizontal: 16, paddingBottom: ins.bottom + 28, gap: 10 }}>
        <Text style={{ fontFamily: font.x, fontSize: 22, color: t.ink }}>{tr('bkLateTitle')}</Text>
        <Text style={{ fontFamily: font.s, fontSize: 13.5, color: t.muted }}>{fill(tr('bkLateText'), { who: booking.staffName ?? booking.salonName })}</Text>
        <View style={{ flexDirection: 'row', gap: 8, marginTop: 6 }}>
          {LATE_OPTIONS.map((m) => {
            const on = pick === m;
            return (
              <Pressable key={m} onPress={() => setPick(m)} accessibilityRole="button" accessibilityState={{ selected: on }} accessibilityLabel={`${m} ${tr('bkMinutes')}`}
                style={{ flex: 1, height: 66, borderRadius: 18, alignItems: 'center', justifyContent: 'center', backgroundColor: on ? t.ink : t.surface, borderWidth: on ? 0 : 1, borderColor: t.line }}>
                <Text style={{ fontFamily: font.x, fontSize: 22, color: on ? '#fff' : t.ink }}>{m === 15 ? '15+' : String(m)}</Text>
                <Text style={{ fontFamily: font.s, fontSize: 11.5, color: on ? '#cfc7e6' : t.muted }}>{tr('bkMinutes')}</Text>
              </Pressable>
            );
          })}
        </View>
        {err ? <Text accessibilityRole="alert" style={{ fontFamily: font.s, fontSize: 13, color: t.gink }}>{err}</Text> : null}
        <Button kind="ink" label={done ? tr('bkLateSent') : fill(tr('bkLateSend'), { n: String(pick) })} disabled={busy || done} onPress={send} style={{ width: '100%', marginTop: 6 }} />
        {free ? (
          <Pressable onPress={() => { onClose(); onReschedule(); }} accessibilityRole="button" accessibilityLabel={tr('bkReschedule')}
            style={{ flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 44, paddingVertical: 12, paddingHorizontal: 14, borderRadius: 16, backgroundColor: t.surface, borderWidth: 1, borderColor: t.line, marginTop: 8 }}>
            <Icon name="repeat" size={20} color={t.vtext} />
            <View style={{ flex: 1 }}>
              <Text style={{ fontFamily: font.b, fontSize: 14.5, color: t.ink }}>{tr('bkReschedule')}</Text>
              <Text style={{ fontFamily: font.s, fontSize: 12.5, color: t.muted }}>{fill(tr('bkStaffFreeToday'), { who: booking.staffName ?? booking.salonName, t: free })}</Text>
            </View>
            <Icon name="chev" size={20} color="#b3a899" />
          </Pressable>
        ) : null}
      </BottomSheet>
  );
}

/** Generic bottom sheet used by the action sheets below. */
function ActionSheet({ open, onClose, title, text, children }: { open: boolean; onClose: () => void; title: string; text?: string; children: React.ReactNode }) {
  const { t } = useTheme(); const ins = useSafeAreaInsets();
  return (
    <BottomSheet open={open} onClose={onClose} radius={24} contentStyle={{ paddingHorizontal: 16, paddingBottom: ins.bottom + 28, gap: 10 }}>
        <Text style={{ fontFamily: font.x, fontSize: 22, color: t.ink }}>{title}</Text>
        {text ? <Text style={{ fontFamily: font.s, fontSize: 13.5, color: t.muted }}>{text}</Text> : null}
        {children}
      </BottomSheet>
  );
}

/** F28: cancel with an optional reason. The contract has no reason field, so the chosen reason stays on screen only. */
function CancelSheet({ open, booking, visitParts, token, onClose, onDone, onReschedule }: { open: boolean; booking: Booking; visitParts: Booking[] | null; token: string; onClose: () => void; onDone: () => void; onReschedule: () => void }) {
  const { t } = useTheme(); const { t: tr, lang } = useI18n(); const ins = useSafeAreaInsets();
  const reasons = [tr('bkReasonPlans'), tr('bkReasonSick'), tr('bkReasonTime'), tr('bkReasonOther')];
  const [reason, setReason] = useState<string | null>(reasons[0]);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [windowH, setWindowH] = useState<number | null>(null);
  useEffect(() => { if (open) { setReason(reasons[0]); setErr(null); } }, [open]);
  useEffect(() => { if (!open) return; let live = true; salonProfile(booking.salonId).then((sp) => { if (live) setWindowH(sp?.cancellationWindowHours ?? null); }).catch(() => {}); return () => { live = false; }; }, [open, booking.salonId]);
  const confirm = async () => {
    setBusy(true); setErr(null);
    // A multi-part visit is cancelled as a whole; the picked reason goes to the salon either way.
    try { if (visitParts && booking.visitId) await cancelVisit(token, booking.visitId, reason ?? undefined); else await cancelBooking(token, booking.id, reason ?? undefined); onDone(); }
    catch (e) { setErr(bookingErrorText(e, tr('error'))); }
    finally { setBusy(false); }
  };
  return (
    <BottomSheet open={open} onClose={onClose} radius={24} contentStyle={{ paddingHorizontal: 16, paddingBottom: ins.bottom + 40 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, padding: 10, borderRadius: 20, backgroundColor: t.vsoft }}>
          <View style={{ width: 52, height: 52, borderRadius: 14, overflow: 'hidden' }}>
            <Photo uri={booking.coverUrl} name={booking.salonName} w={300} style={{ flex: 1 }} />
          </View>
          <View style={{ flex: 1, minWidth: 0 }}>
            <Text style={{ fontFamily: font.b, fontSize: 14, color: t.ink }}>{[booking.serviceName, fmtPrice(booking.price, booking.priceType, booking.priceMax, lang, booking.currency)].filter(Boolean).join(' · ')}</Text>
            <Text style={{ fontFamily: font.s, fontSize: 12.5, color: t.muted, lineHeight: 17 }}>{`${booking.staffName ?? booking.salonName} · ${dateLabel(booking.date)}, ${booking.time}`}</Text>
          </View>
        </View>
        <Text style={{ fontFamily: font.x, fontSize: 25, letterSpacing: -0.75, lineHeight: 29, color: t.ink, marginTop: 18, marginBottom: 8 }}>{tr('bkCancelTitle')}</Text>
        <Text style={{ fontFamily: font.s, fontSize: 14.5, color: t.muted }}>{tr('bkCancelText')}</Text>
        {visitParts ? <Text style={{ fontFamily: font.b, fontSize: 13.5, color: t.ink, marginTop: 6 }}>{`${visitParts.length} xidmətin hamısı ləğv ediləcək`}</Text> : null}
        {windowH != null && windowH > 0 ? <Text style={{ fontFamily: font.b, fontSize: 13, color: t.muted, marginTop: 6 }}>{`Pulsuz ləğv: görüşə ${windowH} saat qalana qədər`}</Text> : null}
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 12 }}>
          {reasons.map((r) => {
            const on = reason === r;
            return (
              <Pressable key={r} onPress={() => setReason(r)} accessibilityRole="button" accessibilityState={{ selected: on }}
                style={{ minHeight: 44, justifyContent: 'center', paddingHorizontal: 14, borderRadius: 999, backgroundColor: t.surface, borderWidth: on ? 2 : 1, borderColor: on ? t.violet : t.line }}>
                <Text style={{ fontFamily: font.s, fontSize: 13.5, color: on ? t.vtext : t.ink }}>{r}</Text>
              </Pressable>
            );
          })}
        </View>
        {err ? <Text accessibilityRole="alert" style={{ fontFamily: font.s, fontSize: 13, color: t.gink, marginTop: 8 }}>{err}</Text> : null}
        <Button kind="ink" label={tr('bkKeep')} onPress={onClose} style={{ width: '100%', marginTop: 18 }} />
        <Pressable onPress={confirm} disabled={busy} accessibilityRole="button" accessibilityLabel={tr('bkCancelConfirm')}
          style={({ pressed }) => ({ height: 52, marginTop: 12, borderRadius: 999, alignItems: 'center', justifyContent: 'center', backgroundColor: t.surface, borderWidth: 1, borderColor: 'rgba(217,45,32,.4)', opacity: busy ? 0.5 : pressed ? 0.88 : 1 })}>
          <Text style={{ fontFamily: font.b, fontSize: 16, color: '#b42318' }}>{tr('bkCancelConfirm')}</Text>
        </Pressable>
        <Text style={{ fontFamily: font.s, fontSize: 11.5, color: t.muted, textAlign: 'center', marginTop: 14 }}>
          {tr('bkWantChange')} <Text onPress={() => { onClose(); onReschedule(); }} accessibilityRole="link" style={{ color: t.ink, textDecorationLine: 'underline' }}>{tr('bkRescheduleTitle')}</Text>
        </Text>
      </BottomSheet>
  );
}

/** F27: pick another day and time. Slots come from the basket endpoint with the booking's own service and master. */
function RescheduleSheet({ open, booking, visitParts, token, onClose, onDone, onVisitDone }: { open: boolean; booking: Booking; visitParts: Booking[] | null; token: string; onClose: () => void; onDone: (d: { date: string; time: string; endTime: string }) => void; onVisitDone: () => void }) {
  const { t } = useTheme(); const { t: tr, lang } = useI18n();
  const days = dayList();
  const [day, setDay] = useState(days[0]);
  const [byDay, setByDay] = useState<Record<string, BasketSlot[]>>({});
  const [pick, setPick] = useState<BasketSlot | null>(null);
  const [loading, setLoading] = useState(false);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const slots = byDay[day] ?? [];
  const dur = booking.endTime ? fmtDur(toMin(booking.endTime) - toMin(booking.time)) : '';
  // A part of a multi-service visit moves with the whole visit: slots are searched for all its services, one master each.
  const visitItems = visitParts?.every((x) => x.serviceId) ? visitParts.map((x) => ({ serviceId: x.serviceId as string, staffId: x.staffId ?? null })) : null;
  const visitKey = visitItems ? visitItems.map((i) => `${i.serviceId}:${i.staffId ?? ''}`).join(',') : '';
  useEffect(() => { if (open) { setDay(days[0]); setPick(null); setErr(null); } }, [open]);
  useEffect(() => {
    if (!open || (!booking.serviceId && !visitItems)) { setByDay({}); return; }
    let live = true;
    setLoading(true);
    Promise.all(days.map((d) => basketSlots(booking.salonId, d, visitItems ?? [{ serviceId: booking.serviceId as string, staffId: booking.staffId ?? null }], { excludeBookingId: booking.id, token }).then((r) => [d, r] as const)))
      .then((rows) => { if (live) setByDay(Object.fromEntries(rows)); })
      .finally(() => { if (live) setLoading(false); });
    return () => { live = false; };
  }, [open, booking.salonId, booking.serviceId, booking.staffId, booking.id, visitKey]);
  const confirm = async () => {
    if (!pick) return;
    setBusy(true); setErr(null);
    try {
      if (visitItems && booking.visitId) { await rescheduleVisit(token, booking.visitId, day, pick.startTime); onVisitDone(); }
      else { await rescheduleBooking(token, booking.id, day, pick.startTime); onDone({ date: day, time: pick.startTime, endTime: pick.endTime }); }
    }
    catch (e) { setErr(bookingErrorText(e, e instanceof ApiError && e.status === 409 ? tr('bkNoSlots') : tr('error'))); }
    finally { setBusy(false); }
  };
  return (
    <ActionSheet open={open} onClose={onClose} title={tr('bkRescheduleTitle')} text={[booking.staffName ?? tr('bkAnyStaff'), dur, tr('bkSameServices')].filter(Boolean).join(' · ')}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, padding: 8, borderRadius: 16, backgroundColor: t.surface, marginTop: 12 }}>
        <View style={{ width: 52, height: 52, borderRadius: 12, overflow: 'hidden' }}>
          <Photo uri={booking.coverUrl} name={booking.salonName} w={300} style={{ flex: 1 }} />
        </View>
        <View style={{ flex: 1 }}>
          <Text style={{ fontFamily: font.b, fontSize: 13.5, color: t.muted, textDecorationLine: 'line-through' }}>{`${dateLabel(booking.date)}, ${booking.time}`}</Text>
          {pick ? <Text style={{ fontFamily: font.s, fontSize: 12, color: t.muted }}>{tr('bkNewLabel')} <Text style={{ fontFamily: font.b, fontSize: 13.5, color: t.vtext }}>{`${dateLabel(day)}, ${pick.startTime}`}</Text></Text> : null}
        </View>
      </View>
      <View style={{ flexDirection: 'row', gap: 7 }}>
        {days.map((d) => {
          const on = d === day;
          const full = !loading && (byDay[d]?.length ?? 0) === 0;
          return (
            <Pressable key={d} onPress={() => { setDay(d); setPick(null); }} accessibilityRole="button" accessibilityState={{ selected: on }} accessibilityLabel={dateLabel(d)}
              style={{ flex: 1, height: 70, borderRadius: 16, alignItems: 'center', justifyContent: 'center', backgroundColor: on ? t.ink : t.surface, borderWidth: on ? 0 : 1, borderColor: t.line }}>
              <Text style={{ fontFamily: font.s, fontSize: 11.5, color: on ? '#d9d1f0' : t.muted }}>{dayShort(d)}</Text>
              <Text style={{ fontFamily: font.x, fontSize: 18, lineHeight: 22, color: on ? '#fff' : full ? '#9a93ad' : t.ink }}>{String(parseIso(d).getDate())}</Text>
              <View style={{ width: 5, height: 5, borderRadius: 3, marginTop: 4, backgroundColor: on ? '#ffc2cf' : full ? '#c9c3d6' : t.ok }} />
            </Pressable>
          );
        })}
      </View>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginTop: 6 }}>
        <Text style={{ fontFamily: font.s, fontSize: 13, color: t.muted }}>{tr('bkFreeTimesTitle')}</Text>
        {!loading && <Text style={{ fontFamily: font.s, fontSize: 13, color: t.muted }}>{fill(tr('bkSlotCount'), { n: String(slots.length) })}</Text>}
      </View>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, minHeight: 44 }}>
        {loading ? <Text style={{ fontFamily: font.s, fontSize: 13, color: t.muted }}>{tr('bkLoading')}</Text>
          : slots.length === 0 ? <Text style={{ fontFamily: font.s, fontSize: 13, color: t.muted }}>{tr('bkNoSlots')}</Text>
          : slots.map((sl) => {
            const on = pick?.startTime === sl.startTime;
            return (
              <Pressable key={sl.startTime} onPress={() => setPick(sl)} accessibilityRole="button" accessibilityState={{ selected: on }}
                style={{ width: '23.3%', height: 44, alignItems: 'center', justifyContent: 'center', borderRadius: 999, backgroundColor: on ? t.violet : t.surface, borderWidth: on ? 0 : 1, borderColor: t.line }}>
                <Text style={{ fontFamily: font.b, fontSize: 15, color: on ? '#fff' : t.ink }}>{sl.startTime}</Text>
              </Pressable>
            );
          })}
      </View>
      {err ? <Text accessibilityRole="alert" style={{ fontFamily: font.s, fontSize: 13, color: t.gink }}>{err}</Text> : null}
      <Button kind="hot" label={pick ? fill(tr('bkMoveTo'), { when: dateLabel(day), t: pick.startTime }) : tr('bkPickTime')} disabled={!pick || busy} onPress={confirm} style={{ width: '100%' }} />
    </ActionSheet>
  );
}

/** F30: stars, quick tags and text. The contract takes a rating and a comment; the quick tags stay on screen only. */
function ReviewSheet({ open, booking, token, onClose, onDone }: { open: boolean; booking: Booking; token: string; onClose: () => void; onDone: () => void }) {
  const { t } = useTheme(); const { t: tr, lang } = useI18n(); const ins = useSafeAreaInsets();
  const [stars, setStars] = useState(0);
  const [tags, setTags] = useState<string[]>([]);
  const [text, setText] = useState('');
  const [shareLook, setShareLook] = useState(false);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const tagList = [tr('bkTagOnTime'), tr('bkTagResult'), tr('bkTagClean'), tr('bkTagKind')];
  const toggle = (k: string) => setTags((cur) => (cur.includes(k) ? cur.filter((x) => x !== k) : [...cur, k]));
  useEffect(() => { if (open) { setErr(null); } }, [open]);
  const send = async () => {
    setBusy(true); setErr(null);
    try { await submitReview(token, { salonId: booking.salonId, appointmentId: booking.id, rating: stars, comment: text.trim() || undefined }); onDone(); }
    catch (e) { setErr(e instanceof ApiError && e.status === 409 ? tr('bkDone') : tr('error')); }
    finally { setBusy(false); }
  };
  return (
    <BottomSheet open={open} onClose={onClose} radius={24} contentStyle={{ paddingHorizontal: 16, paddingBottom: ins.bottom + 28, gap: 10 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
          <View style={{ width: 52, height: 52, borderRadius: 12, overflow: 'hidden' }}>
            <Photo uri={booking.coverUrl} name={booking.salonName} w={300} style={{ flex: 1 }} />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={{ fontFamily: font.b, fontSize: 14, color: t.ink }}>{`${booking.salonName} · ${booking.serviceName}`}</Text>
            <Text style={{ fontFamily: font.s, fontSize: 12.5, color: t.muted }}>{[`${parseIso(booking.date).getDate()} ${monthName(parseIso(booking.date))}`, booking.staffName].filter(Boolean).join(' · ')}</Text>
          </View>
        </View>
        <View style={{ flexDirection: 'row', justifyContent: 'center', gap: 6 }}>
          {[1, 2, 3, 4, 5].map((n) => (
            <Pressable key={n} onPress={() => setStars(n)} accessibilityRole="button" accessibilityLabel={`${n}`} accessibilityState={{ selected: n <= stars }}
              style={{ width: 44, height: 44, alignItems: 'center', justifyContent: 'center' }}>
              <Icon name="star" size={32} color={n <= stars ? t.star : t.line} filled={n <= stars} />
            </Pressable>
          ))}
        </View>
        {stars === 5 ? <Text style={{ fontFamily: font.b, fontSize: 14, color: t.ink, textAlign: 'center' }}>{tr('bkReviewGreat')}</Text> : null}
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
          {tagList.map((k) => {
            const on = tags.includes(k);
            return (
              <Pressable key={k} onPress={() => toggle(k)} accessibilityRole="button" accessibilityState={{ selected: on }}
                style={{ minHeight: 44, justifyContent: 'center', paddingHorizontal: 14, borderRadius: 999, backgroundColor: t.surface, borderWidth: on ? 2 : 1, borderColor: on ? t.violet : t.line }}>
                <Text style={{ fontFamily: font.s, fontSize: 13.5, color: on ? t.vtext : t.ink }}>{k}</Text>
              </Pressable>
            );
          })}
        </View>
        <TextInput value={text} onChangeText={setText} multiline placeholder={tr('bkReviewPlaceholder')} placeholderTextColor={t.muted} accessibilityLabel={tr('bkReviewPlaceholder')}
          style={{ minHeight: 90, borderRadius: 16, backgroundColor: t.surface, borderWidth: 1, borderColor: t.line, padding: 14, fontFamily: font.s, fontSize: 14, color: t.ink, textAlignVertical: 'top' }} />
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, padding: 12, borderRadius: 16, backgroundColor: t.surface, borderWidth: 1, borderColor: t.line }}>
          <View style={{ flex: 1 }}>
            <Text style={{ fontFamily: font.b, fontSize: 13.5, color: t.ink }}>{tr('bkShareLook')}</Text>
            <Text style={{ fontFamily: font.s, fontSize: 12, color: t.muted }}>{tr('bkShareLookSub')}</Text>
          </View>
          <Switch value={shareLook} onValueChange={setShareLook} accessibilityLabel={tr('bkShareLook')} trackColor={{ true: t.violet, false: t.line }} />
        </View>
        {err ? <Text accessibilityRole="alert" style={{ fontFamily: font.s, fontSize: 13, color: t.gink }}>{err}</Text> : null}
        <Button kind="hot" label={tr('bkReviewSend')} disabled={stars === 0 || busy} onPress={send} style={{ width: '100%' }} />
      </BottomSheet>
  );
}
