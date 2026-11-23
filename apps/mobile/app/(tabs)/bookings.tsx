import { useDockInset } from '@/lib/dock';
import { setNavBadges } from '@/lib/nav-badges';
import React, { useEffect, useMemo, useState } from 'react';
import { Linking, RefreshControl, View } from 'react-native';
import { FlashList } from '@shopify/flash-list';
import { Pressable } from '@/components/Pressable';
import { Text } from '@/components/Text';
import { router } from 'expo-router';
import { LinearGradient } from 'expo-linear-gradient';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTheme } from '@/theme/ThemeContext';
import { useI18n } from '@/i18n';
import { Icon } from '@/components/Icon';
import * as Location from 'expo-location';
import { Button, Photo, Ring, Skeleton } from '@/components/ui';
import { dateLabel, fill, fmtPrice, isoDate, monthName, parseIso } from '@/components/booking-ui';
import { bookingEta, listBookings, salonProfile, type Booking, type BookingEta } from '@/lib/api-booking';
import { getSession, onSession } from '@/lib/session';
import { api, type Salon } from '@/lib/api';
import { font } from '@/theme/tokens';

type Tab = 'upcoming' | 'past';
type Filter = 'all' | 'done' | 'cancelled';
const isCancelled = (b: Booking) => b.status.toUpperCase().includes('CANCEL');
const isPast = (b: Booking, today: string) => !isCancelled(b) && (b.status.toUpperCase() === 'COMPLETED' || b.date < today);
const byTime = (a: Booking, b: Booking) => `${a.date}${a.time}`.localeCompare(`${b.date}${b.time}`);
const daysUntil = (iso: string, today: Date) => Math.round((parseIso(iso).getTime() - today.getTime()) / 86400000);

/** F11 (upcoming), F22 (meeting day), F23 and F24 (past and cancelled), F25 (empty). */
export default function Bookings() {
  const { t } = useTheme(); const { t: tr } = useI18n(); const ins = useSafeAreaInsets(); const dockPad = useDockInset();
  const [sess, setSess] = useState(getSession());
  const [rows, setRows] = useState<Booking[] | null | 'error'>(null);
  const [tab, setTab] = useState<Tab>('upcoming');
  const [filter, setFilter] = useState<Filter>('all');
  useEffect(() => onSession(setSess), []);

  const load = () => {
    if (!sess?.token) return;
    setRows(null);
    listBookings(sess.token).then(setRows).catch(() => setRows('error'));
  };
  useEffect(load, [sess?.token]); // eslint-disable-line react-hooks/exhaustive-deps

  const today = useMemo(() => { const d = new Date(); d.setHours(0, 0, 0, 0); return d; }, []);
  const todayIso = isoDate(today);
  const list = Array.isArray(rows) ? rows : [];
  const upcoming = useMemo(() => list.filter((b) => !isCancelled(b) && !isPast(b, todayIso)).sort(byTime), [list, todayIso]);
  useEffect(() => { if (Array.isArray(rows)) setNavBadges({ bookings: upcoming.length }); }, [rows, upcoming.length]);
  const past = useMemo(() => list.filter((b) => isCancelled(b) || isPast(b, todayIso)).sort((a, b) => byTime(b, a)), [list, todayIso]);
  const pastShown = past.filter((b) => filter === 'all' || (filter === 'cancelled' ? isCancelled(b) : !isCancelled(b)));
  const next = upcoming[0];
  const nextIsToday = !!next && next.date === todayIso;
  const [eta, setEta] = useState<BookingEta | null>(null);
  const [staffAvatar, setStaffAvatar] = useState<string | null>(null);
  useEffect(() => {
    if (!sess?.token || !next || !nextIsToday) { setEta(null); setStaffAvatar(null); return; }
    let live = true;
    const load2 = async () => {
      let pos: { lat: number; lng: number } | null = null;
      try {
        const perm = await Location.getForegroundPermissionsAsync();
        if (perm.granted) { const p = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced }); pos = { lat: p.coords.latitude, lng: p.coords.longitude }; }
      } catch { pos = null; }
      const [e, salon] = await Promise.all([bookingEta(sess.token, next.id, pos), salonProfile(next.salonId).catch(() => null)]);
      if (!live) return;
      setEta(e);
      setStaffAvatar(salon?.staff.find((s) => s.id === next.staffId)?.avatarUrl ?? null);
    };
    void load2();
    return () => { live = false; };
  }, [sess?.token, next?.id, nextIsToday]); // eslint-disable-line react-hooks/exhaustive-deps
  const etaText = !eta ? null
    : eta.travelMinutes != null ? fill(tr('bkLeaveIn'), { n: String(Math.max(0, eta.minutesUntilStart - eta.travelMinutes)) })
    : eta.minutesUntilStart > 0 ? fill(tr('bkMinutesLeft'), { n: String(eta.minutesUntilStart) }) : null;

  if (!sess) {
    return (
      <View style={{ flex: 1, backgroundColor: t.canvas, paddingTop: ins.top + 10, paddingHorizontal: 16 }}>
        <Text style={{ fontFamily: font.x, fontSize: 30, letterSpacing: -1, color: t.ink, paddingVertical: 8 }}>{tr('tabBookings')}</Text>
        <View style={{ flex: 1, justifyContent: 'center', gap: 14 }}>
          <Text style={{ fontFamily: font.x, fontSize: 22, color: t.ink }}>{tr('bkGuestTitle')}</Text>
          <Text style={{ fontFamily: font.s, fontSize: 14.5, lineHeight: 20, color: t.muted }}>{tr('bkGuestText')}</Text>
          <Button label={tr('signIn')} onPress={() => router.push('/auth' as any)} style={{ width: '100%' }} />
        </View>
      </View>
    );
  }

  const laterRows = upcoming.slice(nextIsToday ? 0 : 1);
  const ready = rows !== null && rows !== 'error' && list.length > 0;
  type Item = { id: string; kind: 'row' | 'past'; b: Booking; month: string | null };
  const items: Item[] = !ready ? [] : tab === 'upcoming' ? laterRows.map((b) => ({ id: b.id, kind: 'row' as const, b, month: null }))
    : pastShown.map((b, i) => { const m = monthName(parseIso(b.date)); return { id: b.id, kind: 'past' as const, b, month: i === 0 || monthName(parseIso(pastShown[i - 1].date)) !== m ? m : null }; });
  const header = (
    <>
      <Text style={{ fontFamily: font.x, fontSize: 30, letterSpacing: -1, color: t.ink, paddingVertical: 8 }}>{tr('tabBookings')}</Text>
      <View style={{ flexDirection: 'row', padding: 4, borderRadius: 999, backgroundColor: t.fill2 }}>
        {(['upcoming', 'past'] as Tab[]).map((k) => {
          const on = tab === k;
          return (
            <Pressable key={k} onPress={() => setTab(k)} accessibilityRole="tab" accessibilityState={{ selected: on }} style={{ flex: 1, height: 38, borderRadius: 999, alignItems: 'center', justifyContent: 'center', backgroundColor: on ? t.surface : 'transparent' }}>
              <Text style={{ fontFamily: font.b, fontSize: 14, color: on ? t.ink : t.muted }}>{k === 'upcoming' ? `${tr('bkTabUpcoming')} · ${upcoming.length}` : tr('bkTabPast')}</Text>
            </Pressable>
          );
        })}
      </View>

      {rows === null ? (
        <View style={{ marginTop: 16, gap: 12 }}><Skeleton w="100%" h={200} r={28} /><Skeleton w="100%" h={70} r={22} /></View>
      ) : rows === 'error' ? (
        <View style={{ marginTop: 24, gap: 12 }}>
          <Text style={{ fontFamily: font.s, fontSize: 14, color: t.gink }}>{tr('error')}</Text>
          <Button kind="outline" label={tr('bkRetry')} onPress={load} style={{ alignSelf: 'flex-start' }} />
        </View>
      ) : list.length === 0 ? (
        <Empty />
      ) : tab === 'upcoming' ? (
        <View style={{ marginTop: 16, gap: 10 }}>
          {next && nextIsToday && (
            <View style={{ borderRadius: 24, backgroundColor: t.ink, padding: 18, gap: 8 }}>
              <View style={{ position: 'absolute', right: 14, top: 14 }}>
                <Ring size={46} uri={staffAvatar} name={next.staffName ?? next.salonName} />
              </View>
              <Text style={{ fontFamily: font.s, fontSize: 13, color: '#cfc7e6' }}>{tr('bkTodayLeave')}</Text>
              <Text style={{ fontFamily: font.x, fontSize: 26, color: '#fff', letterSpacing: -0.5 }}>{`${next.time} · ${next.salonName}`}</Text>
              <Text style={{ fontFamily: font.s, fontSize: 13.5, color: '#cfc7e6' }}>{[next.serviceName, next.staffName, etaText].filter(Boolean).join(' · ')}</Text>
              <View style={{ height: 36, marginTop: 12, marginBottom: 14 }}>
                <View style={{ position: 'absolute', left: 14, right: 14, top: '50%', borderTopWidth: 2, borderStyle: 'dashed', borderColor: 'rgba(255,255,255,.3)' }} />
                <View style={{ position: 'absolute', left: 14, width: '20%', top: '50%', marginTop: -1, height: 2, backgroundColor: '#fff' }} />
                <View style={{ position: 'absolute', left: '12%', top: 2, width: 32, height: 32, borderRadius: 16, backgroundColor: '#fff', alignItems: 'center', justifyContent: 'center' }}>
                  <Icon name="walk" size={16} color={t.ink} />
                </View>
                <View style={{ position: 'absolute', right: 0, top: 2, width: 32, height: 32, borderRadius: 16, backgroundColor: t.violet, alignItems: 'center', justifyContent: 'center' }}>
                  <Icon name="pin" size={16} color="#fff" />
                </View>
              </View>
              <View style={{ flexDirection: 'row', gap: 8, marginTop: 6 }}>
                <Button kind="white" size="md" label={tr('bkRoute')} onPress={() => Linking.openURL(`https://maps.google.com/?q=${encodeURIComponent(next.address ?? next.salonName)}`).catch(() => {})} style={{ flex: 1 }} />
                <Button kind="hot" size="md" label={tr('bkLate')} onPress={() => router.push(`/booking/${next.id}?sheet=late` as any)} style={{ flex: 1 }} />
              </View>
            </View>
          )}
          {next && !nextIsToday && <NextCard b={next} days={daysUntil(next.date, today)} />}
          {upcoming.slice(nextIsToday ? 0 : 1).length > 0 && <Text style={{ fontFamily: font.b, fontSize: 16, color: t.ink, marginTop: 10 }}>{tr('bkLater')}</Text>}
        </View>
      ) : (
        <View style={{ marginTop: 16 }}>
          <View style={{ flexDirection: 'row', gap: 8, flexWrap: 'wrap' }}>
            {(['all', 'done', 'cancelled'] as Filter[]).map((k) => {
              const on = filter === k;
              return (
                <Pressable key={k} onPress={() => setFilter(k)} accessibilityRole="button" accessibilityState={{ selected: on }}
                  style={{ minHeight: 44, justifyContent: 'center', paddingHorizontal: 14, borderRadius: 999, backgroundColor: on ? t.ink : t.surface, borderWidth: on ? 0 : 1, borderColor: t.line }}>
                  <Text style={{ fontFamily: font.s, fontSize: 13.5, color: on ? t.canvas : t.ink }}>{`${tr(k === 'all' ? 'bkFilterAll' : k === 'done' ? 'bkFilterDone' : 'bkFilterCancelled')}${k === 'cancelled' && on ? ` · ${past.filter(isCancelled).length}` : ''}`}</Text>
                </Pressable>
              );
            })}
          </View>
          {pastShown.length === 0 && <Text style={{ fontFamily: font.s, fontSize: 14, color: t.muted, marginTop: 20 }}>{tr('bkNoPast')}</Text>}
        </View>
      )}
    </>
  );
  return (
    <FlashList
      data={items}
      keyExtractor={(it) => it.id}
      getItemType={(it) => it.kind + (it.month ? '-m' : '')}
      ListHeaderComponent={header}
      renderItem={({ item }) => item.kind === 'row' ? <View style={{ marginTop: 10 }}><Row b={item.b} /></View> : (
        <View>
          {item.month && <Text style={{ fontFamily: font.b, fontSize: 13, color: t.muted, marginTop: 16, textTransform: 'capitalize' }}>{item.month}</Text>}
          <PastCard b={item.b} />
        </View>
      )}
      refreshControl={<RefreshControl refreshing={rows === null && !!sess?.token} onRefresh={load} tintColor={t.violet} colors={[t.violet]} />}
      showsVerticalScrollIndicator={false}
      overScrollMode="never"
      style={{ flex: 1, backgroundColor: t.canvas }}
      contentContainerStyle={{ paddingTop: ins.top + 10, paddingHorizontal: 16, paddingBottom: dockPad }}
    />
  );
}

function NextCard({ b, days }: { b: Booking; days: number }) {
  const { t } = useTheme(); const { t: tr } = useI18n();
  return (
    <View style={{ borderRadius: 24, backgroundColor: t.ink, padding: 18, marginTop: 6 }}>
      <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: 8 }}>
        <Text style={{ fontFamily: font.x, fontSize: 40, color: '#fff', letterSpacing: -1 }}>{`${days} ${tr('bkDaysUnit')}`}</Text>
        <Text style={{ fontFamily: font.s, fontSize: 15, color: '#cfc7e6' }}>{tr('bkLeft')}</Text>
      </View>
      <Text style={{ fontFamily: font.x, fontSize: 18, color: '#fff', marginTop: 10 }}>{b.serviceName}</Text>
      <Text style={{ fontFamily: font.s, fontSize: 13.5, color: '#cfc7e6', marginTop: 4 }}>{`${dateLabel(b.date)} · ${b.time} · ${b.salonName}`}</Text>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: 12 }}>
        <Photo uri={b.coverUrl} name={b.salonName} w={92} style={{ width: 34, height: 34, borderRadius: 17 }} />
        <Text style={{ flex: 1, fontFamily: font.s, fontSize: 12.5, color: '#fff' }}>{[b.staffName, b.price != null ? fmtPrice(b.price) : null, tr('bkPayAtSalonShort')].filter(Boolean).join(' · ')}</Text>
      </View>
      <View style={{ flexDirection: 'row', gap: 8, marginTop: 14 }}>
        <Button kind="white" size="md" label={tr('bkRoute')} onPress={() => Linking.openURL(`https://maps.google.com/?q=${encodeURIComponent(b.address ?? b.salonName)}`).catch(() => {})} style={{ flex: 1 }} />
        {/* Calendar write is not wired yet (expo-calendar is in deps, unused), so the action stays disabled as in F11. */}
        <Button kind="outline" size="md" label="Təqvim" disabled onPress={() => {}} style={{ flex: 1 }} />
        <Button kind="outline" size="md" label={tr('bkCancel')} onPress={() => router.push(`/booking/${b.id}?sheet=cancel` as any)} style={{ flex: 1 }} />
      </View>
    </View>
  );
}

const Row = React.memo(function Row({ b }: { b: Booking }) {
  const { t } = useTheme();
  return (
    <Pressable onPress={() => router.push(`/booking/${b.id}` as any)} accessibilityRole="button" accessibilityLabel={b.serviceName} style={{ flexDirection: 'row', gap: 12, alignItems: 'center', backgroundColor: t.surface, borderRadius: 22, padding: 10, borderWidth: 1, borderColor: t.line }}>
      <Photo uri={b.coverUrl} name={b.salonName} w={160} style={{ width: 58, height: 58, borderRadius: 16 }} />
      <View style={{ flex: 1, minWidth: 0 }}>
        <Text numberOfLines={1} style={{ fontFamily: font.b, fontSize: 14.5, color: t.ink }}>{`${b.serviceName}`}</Text>
        <Text numberOfLines={1} style={{ fontFamily: font.s, fontSize: 12.5, color: t.muted, marginTop: 2 }}>{`${dateLabel(b.date)} · ${b.time} · ${b.salonName}`}</Text>
      </View>
      <Icon name="chev" size={18} color={t.ink3} />
    </Pressable>
  );
});

const PastCard = React.memo(function PastCard({ b }: { b: Booking }) {
  const { t } = useTheme(); const { t: tr } = useI18n();
  const cancelled = isCancelled(b);
  return (
    <View style={{ backgroundColor: t.surface, borderRadius: 20, overflow: 'hidden', borderWidth: 1, borderColor: t.line, marginTop: 12 }}>
      <Pressable onPress={() => router.push(`/booking/${b.id}` as any)} accessibilityRole="button" style={{ height: 138 }}>
        <Photo uri={b.coverUrl} name={b.salonName} w={390} style={{ position: 'absolute', left: 0, right: 0, top: 0, bottom: 0, opacity: cancelled ? 0.85 : 1 }} />
        <LinearGradient colors={['rgba(29,23,48,0)', 'rgba(29,23,48,.75)']} locations={[0.4, 1]} style={{ position: 'absolute', left: 0, right: 0, top: 0, bottom: 0 }} />
        <View style={{ position: 'absolute', top: 10, left: 10, alignSelf: 'flex-start', backgroundColor: 'rgba(255,255,255,.92)', borderRadius: 999, paddingHorizontal: 9, height: 24, justifyContent: 'center' }}>
          <Text style={{ fontFamily: font.b, fontSize: 11.5, color: cancelled ? t.muted : '#1d1730' }}>{cancelled ? tr(b.cancelledBy === 'SALON' ? 'bkBySalon' : 'bkByCustomer') : tr('bkDone')}</Text>
        </View>
        <View style={{ position: 'absolute', left: 14, right: 14, bottom: 12 }}>
          <Text style={{ fontFamily: font.b, fontSize: 17, letterSpacing: -0.2, color: '#fff' }}>{b.serviceName}</Text>
          <Text style={{ fontFamily: font.s, fontSize: 12.5, color: '#fff' }}>{`${b.salonName} · ${dateLabel(b.date)}`}</Text>
        </View>
      </Pressable>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 12, paddingVertical: 10 }}>
        <Photo uri={null} name={b.staffName ?? b.salonName} w={60} style={{ width: 30, height: 30, borderRadius: 15 }} />
        <View style={{ flex: 1 }}>
          <Text style={{ fontFamily: font.b, fontSize: 13.5, color: t.ink }}>{[b.staffName, b.price != null ? fmtPrice(b.price) : null].filter(Boolean).join(' · ')}</Text>
          <Text style={{ fontFamily: font.s, fontSize: 12.5, color: t.muted }}>{cancelled ? b.time : tr('bkPayAtSalonShort')}</Text>
        </View>
        {!cancelled && <Button kind="soft" size="sm" label={tr('bkReview')} onPress={() => router.push(`/booking/${b.id}?sheet=review` as any)} />}
        <Button kind="ink" size="sm" label={tr('bkRebook')} onPress={() => router.push(`/book/${b.salonId}` as any)} />
      </View>
    </View>
  );
});

/** F25 / W19: a fan of real salon photos (brand gradients when none), a headline, text and two CTAs. No stock images, no fake rows. */
function Empty() {
  const { t } = useTheme(); const { t: tr } = useI18n();
  const [salons, setSalons] = useState<Salon[]>([]);
  useEffect(() => { api.showcase(6).then(setSalons).catch(() => {}); }, []);
  const open = salons.filter((x) => x.openNow === true).slice(0, 3);
  const fan = [0, 1, 2].map((i) => salons[i] ?? null);
  const names = ['booqi', 'salon', 'look'];
  return (
    <View style={{ marginTop: 6 }}>
      <View style={{ height: 250 }}>
        <Tile left={24} top={24} w={118} h={150} rotate="-7deg" s={fan[0]} name={names[0]} />
        <Tile left={128} top={6} w={120} h={160} rotate="3deg" z={2} s={fan[1]} name={names[1]} />
        <Tile left={232} top={34} w={108} h={140} rotate="8deg" s={fan[2]} name={names[2]} />
        <View style={{ position: 'absolute', left: 0, right: 0, top: 186, alignItems: 'center' }}>
          <Text style={{ fontFamily: font.b, fontSize: 22, letterSpacing: -0.4, color: t.ink }}>{tr('bkEmptyTitle')}</Text>
          <Text style={{ fontFamily: font.s, fontSize: 14, color: t.muted, textAlign: 'center', marginTop: 2 }}>{tr('bkEmptyText')}</Text>
        </View>
      </View>
      <Button label={tr('bkDiscover')} onPress={() => router.navigate('/search')} style={{ width: '100%', marginTop: 8 }} />
      <Button kind="outline" label={tr('tabHome')} onPress={() => router.navigate('/')} style={{ width: '100%', marginTop: 10 }} />
      <Button kind="soft" label={tr('bkSeeLooks')} onPress={() => router.navigate('/looks')} style={{ width: '100%', marginTop: 10 }} />
      {open.length > 0 && (
        <View style={{ marginTop: 24, gap: 10 }}>
          <Text style={{ fontFamily: font.x, fontSize: 18, color: t.ink }}>{tr('hOpenNow')}</Text>
          {open.map((x) => (
            <Pressable key={x.id} onPress={() => router.push({ pathname: '/salon/[id]', params: { id: x.id } } as any)} accessibilityRole="button" style={{ flexDirection: 'row', alignItems: 'center', gap: 12, padding: 10, borderRadius: 18, backgroundColor: t.surface }}>
              <Photo uri={x.photos[0] ?? x.coverImageUrl} name={x.name} category={x.category} w={96} style={{ width: 48, height: 48, borderRadius: 24 }} />
              <View style={{ flex: 1 }}><Text numberOfLines={1} style={{ fontFamily: font.b, fontSize: 15, color: t.ink }}>{x.name}</Text><Text numberOfLines={1} style={{ fontFamily: font.s, fontSize: 12.5, color: t.muted }}>{x.city ?? ''}</Text></View>
            </Pressable>))}
        </View>
      )}
    </View>
  );
}

function Tile({ left, top, w, h, rotate, z, s, name }: { left: number; top: number; w: number; h: number; rotate: string; z?: number; s: Salon | null; name: string }) {
  const { t } = useTheme();
  return (
    <View style={{ position: 'absolute', left, top, width: w, height: h, borderRadius: 24, borderWidth: 4, borderColor: t.dark ? t.canvas : '#fff', overflow: 'hidden', backgroundColor: t.fill2, transform: [{ rotate }], zIndex: z }}>
      <Photo uri={s ? (s.photos[0] ?? s.coverImageUrl) : null} name={s?.name ?? name} category={s?.category} w={w * 2} style={{ width: '100%', height: '100%' }} />
    </View>
  );
}
