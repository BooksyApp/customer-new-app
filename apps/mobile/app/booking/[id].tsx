import React, { useEffect, useState } from 'react';
import { Linking, Modal, Pressable, ScrollView, Text, TextInput, View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTheme } from '@/theme/ThemeContext';
import { useI18n } from '@/i18n';
import { Icon } from '@/components/Icon';
import { Button, Photo, Ring, Skeleton } from '@/components/ui';
import { BackCircle, dateLabel, fill, fmtPrice, isoDate } from '@/components/booking-ui';
import { ApiError, lateBooking, listBookings, type Booking } from '@/lib/api-booking';
import { getSession, onSession } from '@/lib/session';
import { font } from '@/theme/tokens';

const LATE_OPTIONS = [5, 10, 15];

/** F26: booking detail. F29 ("Gecikirəm") is the late sheet, opened from here or from the meeting-day card. */
export default function BookingDetail() {
  const { id = '', sheet } = useLocalSearchParams<{ id: string; sheet?: string }>();
  const { t } = useTheme(); const { t: tr } = useI18n(); const ins = useSafeAreaInsets();
  const [sess, setSess] = useState(getSession());
  const [b, setB] = useState<Booking | null | 'error'>(null);
  const [late, setLate] = useState(sheet === 'late');
  const [resch, setResch] = useState(false);
  const [cancelSheet, setCancelSheet] = useState(false);
  const [review, setReview] = useState(sheet === 'review');
  useEffect(() => onSession(setSess), []);
  useEffect(() => {
    if (!sess?.token) return;
    listBookings(sess.token).then((rows) => setB(rows.find((r) => r.id === id) ?? 'error')).catch(() => setB('error'));
  }, [id, sess?.token]);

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
        <Text style={{ fontFamily: font.s, fontSize: 14, color: t.gink }}>{tr('error')}</Text>
      </View>
    );
  }

  const today = isoDate(new Date());
  const isToday = b.date === today;
  const cancelled = b.status.toUpperCase().includes('CANCEL');
  const completed = b.status.toUpperCase() === 'COMPLETED' || b.date < today;
  const late_ = (
    <LateSheet open={late} booking={b} onClose={() => setLate(false)} onSent={(m) => setB({ ...b, lateMinutes: m })} token={sess.token} />
  );

  return (
    <View style={{ flex: 1, backgroundColor: t.canvas }}>
      <View style={{ position: 'absolute', left: 0, right: 0, top: 0, height: 300 }}>
        <Photo uri={b.coverUrl} name={b.salonName} w={390} style={{ flex: 1 }} />
      </View>
      <View style={{ position: 'absolute', top: ins.top + 6, left: 16, right: 16, flexDirection: 'row', justifyContent: 'space-between', zIndex: 2 }}>
        <BackCircle />
        <Pressable accessibilityRole="button" accessibilityLabel={tr('bkShare')} onPress={() => {}} disabled
          style={{ width: 40, height: 40, borderRadius: 20, backgroundColor: t.surface, alignItems: 'center', justifyContent: 'center', opacity: 0.5 }}>
          <Icon name="share" size={18} color={t.ink} />
        </Pressable>
      </View>

      <ScrollView style={{ flex: 1 }} contentContainerStyle={{ paddingTop: 236, paddingHorizontal: 16, paddingBottom: ins.bottom + 150 }} showsVerticalScrollIndicator={false}>
        <View style={{ backgroundColor: t.canvas, borderRadius: 28, padding: 18, gap: 10 }}>
          <View style={{ alignSelf: 'flex-start', flexDirection: 'row', alignItems: 'center', gap: 5, height: 24, paddingHorizontal: 9, borderRadius: 999, backgroundColor: cancelled ? t.fill2 : t.oksoft }}>
            <Icon name={cancelled ? 'x' : 'check'} size={13} color={cancelled ? t.muted : t.ok} />
            <Text style={{ fontFamily: font.b, fontSize: 11.5, color: cancelled ? t.muted : t.ok }}>{cancelled ? tr('bkCancelledTag') : tr('bkConfirmedTag')}</Text>
          </View>
          <Text style={{ fontFamily: font.x, fontSize: 26, letterSpacing: -0.6, color: t.ink, lineHeight: 30 }}>{b.serviceName}</Text>
          <Text style={{ fontFamily: font.s, fontSize: 13.5, color: t.muted }}>{[b.salonName, b.address].filter(Boolean).join(' · ')}</Text>
          <View style={{ flexDirection: 'row', gap: 12, marginTop: 4 }}>
            <View style={{ flex: 1 }}>
              <Text style={{ fontFamily: font.s, fontSize: 11.5, color: t.muted, textTransform: 'uppercase' }}>{tr('bkDate')}</Text>
              <Text style={{ fontFamily: font.b, fontSize: 16, color: t.ink }}>{dateLabel(b.date)}</Text>
            </View>
            <View style={{ flex: 1 }}>
              <Text style={{ fontFamily: font.s, fontSize: 11.5, color: t.muted, textTransform: 'uppercase' }}>{tr('bkTime')}</Text>
              <Text style={{ fontFamily: font.b, fontSize: 16, color: t.ink }}>{b.endTime ? `${b.time}–${b.endTime}` : b.time}</Text>
            </View>
          </View>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 6 }}>
            <Ring uri={null} name={b.staffName ?? b.salonName} size={40} />
            <View style={{ flex: 1 }}>
              <Text style={{ fontFamily: font.b, fontSize: 14, color: t.ink }}>{b.staffName ?? tr('bkAnyStaff')}</Text>
              <Text style={{ fontFamily: font.s, fontSize: 12, color: t.muted }}>{tr('bkMaster')}</Text>
            </View>
          </View>
          {b.price != null && (
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', borderTopWidth: 1, borderTopColor: t.line, paddingTop: 12 }}>
              <Text style={{ fontFamily: font.b, fontSize: 16, color: t.ink }}>{tr('bkTotalAtSalon')}</Text>
              <Text style={{ fontFamily: font.b, fontSize: 16, color: t.ink }}>{fmtPrice(b.price)}</Text>
            </View>
          )}
          {b.lateMinutes != null && <Text style={{ fontFamily: font.s, fontSize: 13, color: t.vtext }}>{fill(tr('bkLateSentNote'), { n: String(b.lateMinutes) })}</Text>}
          <View style={{ flexDirection: 'row', gap: 8, marginTop: 6 }}>
            <Button kind="soft" size="md" label={tr('bkRoute')} onPress={() => Linking.openURL(`https://maps.google.com/?q=${encodeURIComponent(b.address ?? b.salonName)}`).catch(() => {})} style={{ flex: 1 }} />
            {!cancelled && <Button kind="hot" size="md" label={tr('bkLate')} disabled={!isToday} onPress={() => setLate(true)} style={{ flex: 1 }} />}
          </View>
          {!cancelled && !isToday && <Text style={{ fontFamily: font.s, fontSize: 12, color: t.muted }}>{tr('bkLateOnlyToday')}</Text>}
        </View>
      </ScrollView>

      {!cancelled && (
        <View style={{ position: 'absolute', left: 0, right: 0, bottom: 0, paddingTop: 12, paddingHorizontal: 16, paddingBottom: ins.bottom + 12, backgroundColor: t.surface, borderTopWidth: 1, borderTopColor: t.line, gap: 6 }}>
          {completed ? (
            <Button kind="hot" label={tr('bkReview')} onPress={() => setReview(true)} style={{ width: '100%' }} />
          ) : (
            <View style={{ flexDirection: 'row', gap: 10 }}>
              <Button kind="outline" label={tr('bkReschedule')} onPress={() => setResch(true)} style={{ flex: 1 }} />
              <Button kind="outline" label={tr('bkCancel')} onPress={() => setCancelSheet(true)} style={{ flex: 1 }} />
            </View>
          )}
          <Text style={{ fontFamily: font.s, fontSize: 12, color: t.muted, textAlign: 'center' }}>{tr('bkNotYet')}</Text>
        </View>
      )}
      {late_}
      <ActionSheet open={resch} onClose={() => setResch(false)} title={tr('bkRescheduleTitle')} text={`${b.serviceName} · ${b.staffName ?? tr('bkAnyStaff')}`}>
        <Button disabled label={tr('bkConfirmNewTime')} onPress={() => {}} style={{ width: '100%' }} />
        <Text style={{ fontFamily: font.s, fontSize: 12, color: t.muted, textAlign: 'center' }}>{tr('bkNotYet')}</Text>
      </ActionSheet>
      <CancelSheet open={cancelSheet} onClose={() => setCancelSheet(false)} />
      <ReviewSheet open={review} onClose={() => setReview(false)} title={b.serviceName} />
    </View>
  );
}

/** F29: tell the salon how late. Only on the booking's day (the server answers 409 otherwise). */
function LateSheet({ open, booking, onClose, onSent, token }: { open: boolean; booking: Booking; onClose: () => void; onSent: (m: number) => void; token: string }) {
  const { t } = useTheme(); const { t: tr } = useI18n(); const ins = useSafeAreaInsets();
  const [pick, setPick] = useState(10);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [done, setDone] = useState(false);
  useEffect(() => { if (open) { setDone(false); setErr(null); } }, [open]);
  const send = async () => {
    setBusy(true); setErr(null);
    try { const r = await lateBooking(token, booking.id, pick); setDone(true); onSent(r.lateMinutes ?? pick); }
    catch (e) { setErr(e instanceof ApiError && e.status === 409 ? tr('bkLateOnlyToday') : tr('error')); }
    finally { setBusy(false); }
  };
  return (
    <Modal visible={open} transparent animationType="fade" onRequestClose={onClose}>
      <Pressable onPress={onClose} style={{ flex: 1, backgroundColor: 'rgba(20,14,36,.45)' }} accessibilityLabel={tr('bkClose')} />
      <View style={{ position: 'absolute', left: 0, right: 0, bottom: 0, backgroundColor: t.canvas, borderTopLeftRadius: 24, borderTopRightRadius: 24, paddingTop: 10, paddingHorizontal: 18, paddingBottom: ins.bottom + 28, gap: 10 }}>
        <View style={{ width: 40, height: 5, borderRadius: 3, backgroundColor: t.line, alignSelf: 'center', marginBottom: 8 }} />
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
      </View>
    </Modal>
  );
}

/** Generic bottom sheet used by the action sheets below. */
function ActionSheet({ open, onClose, title, text, children }: { open: boolean; onClose: () => void; title: string; text?: string; children: React.ReactNode }) {
  const { t } = useTheme(); const ins = useSafeAreaInsets();
  return (
    <Modal visible={open} transparent animationType="fade" onRequestClose={onClose}>
      <Pressable onPress={onClose} style={{ flex: 1, backgroundColor: 'rgba(20,14,36,.45)' }} />
      <View style={{ position: 'absolute', left: 0, right: 0, bottom: 0, backgroundColor: t.canvas, borderTopLeftRadius: 24, borderTopRightRadius: 24, paddingTop: 10, paddingHorizontal: 18, paddingBottom: ins.bottom + 28, gap: 10 }}>
        <View style={{ width: 40, height: 5, borderRadius: 3, backgroundColor: t.line, alignSelf: 'center', marginBottom: 8 }} />
        <Text style={{ fontFamily: font.x, fontSize: 22, color: t.ink }}>{title}</Text>
        {text ? <Text style={{ fontFamily: font.s, fontSize: 13.5, color: t.muted }}>{text}</Text> : null}
        {children}
      </View>
    </Modal>
  );
}

/** F28: cancel with an optional reason. Submit is disabled until the cancel endpoint is in the contract. */
function CancelSheet({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { t } = useTheme(); const { t: tr } = useI18n();
  const [reason, setReason] = useState<string | null>(null);
  const reasons = [tr('bkReasonPlans'), tr('bkReasonSick'), tr('bkReasonTime'), tr('bkReasonOther')];
  return (
    <ActionSheet open={open} onClose={onClose} title={tr('bkCancelTitle')} text={tr('bkCancelText')}>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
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
      <Button kind="ink" label={tr('bkKeep')} onPress={onClose} style={{ width: '100%', marginTop: 6 }} />
      <Button kind="outline" label={tr('bkCancelConfirm')} disabled style={{ width: '100%' }} />
      <Text style={{ fontFamily: font.s, fontSize: 12, color: t.muted, textAlign: 'center' }}>{tr('bkNotYet')}</Text>
    </ActionSheet>
  );
}

/** F30: stars, quick tags and text. Submit is disabled until the review endpoint is in the contract. */
function ReviewSheet({ open, onClose, title }: { open: boolean; onClose: () => void; title: string }) {
  const { t } = useTheme(); const { t: tr } = useI18n();
  const [stars, setStars] = useState(0);
  const [tags, setTags] = useState<string[]>([]);
  const [text, setText] = useState('');
  const tagList = [tr('bkTagOnTime'), tr('bkTagResult'), tr('bkTagClean'), tr('bkTagKind')];
  const toggle = (k: string) => setTags((cur) => (cur.includes(k) ? cur.filter((x) => x !== k) : [...cur, k]));
  return (
    <ActionSheet open={open} onClose={onClose} title={tr('bkReviewTitle')} text={title}>
      <View style={{ flexDirection: 'row', justifyContent: 'center', gap: 6 }}>
        {[1, 2, 3, 4, 5].map((n) => (
          <Pressable key={n} onPress={() => setStars(n)} accessibilityRole="button" accessibilityLabel={`${n}`} accessibilityState={{ selected: n <= stars }}
            style={{ width: 44, height: 44, alignItems: 'center', justifyContent: 'center' }}>
            <Icon name="star" size={32} color={n <= stars ? t.star : t.line} filled={n <= stars} />
          </Pressable>
        ))}
      </View>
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
      <Button disabled label={tr('bkReviewSend')} onPress={() => {}} style={{ width: '100%' }} />
      <Text style={{ fontFamily: font.s, fontSize: 12, color: t.muted, textAlign: 'center' }}>{tr('bkNotYet')}</Text>
    </ActionSheet>
  );
}
