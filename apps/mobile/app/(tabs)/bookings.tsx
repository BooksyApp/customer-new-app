import { useDockInset } from '@/lib/dock';
import { setNavBadges } from '@/lib/nav-badges';
import { useLive } from '@/lib/live';
import React, { useEffect, useMemo, useState } from 'react';
import { Linking, RefreshControl, ScrollView, View } from 'react-native';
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
import { useFeatures } from '@/lib/api-account';
import { Button, MeshBg, Photo, Ring, Skeleton } from '@/components/ui';
import { dateLabel, fill, fmtPrice, isoDate, monthName, parseIso } from '@/components/booking-ui';
import { bookingEta, bookingStatusTag, groupVisits, listBookings, packageTitle, salonProfile, type Booking, type BookingEta } from '@/lib/api-booking';
import { getSession, isSessionReady, loadSession, onSession } from '@/lib/session';
import { api, type Salon } from '@/lib/api';
import { font } from '@/theme/tokens';
import { noteVisits } from '@/lib/rate';

type Tab = 'upcoming' | 'past';
type Filter = 'all' | 'done' | 'cancelled';
const isCancelled = (b: Booking) => /CANCEL|DECLIN|REJECT/i.test(b.status);
const isPast = (b: Booking, today: string) => !isCancelled(b) && (/^(COMPLETED|NO_SHOW)$/i.test(b.status) || b.date < today);
const byTime = (a: Booking, b: Booking) => `${a.date}${a.time}`.localeCompare(`${b.date}${b.time}`);
const isOffline = (e: unknown) => e instanceof TypeError || /network|failed to fetch|offline/i.test(String((e as any)?.message ?? ''));
const daysUntil = (iso: string, today: Date) => Math.round((parseIso(iso).getTime() - today.getTime()) / 86400000);

/** F11 (upcoming), F22 (meeting day), F23/F24 (past, cancelled), F70 (guest), F72 (no bookings), F74 (upcoming empty), F76 (past empty), F78 (loading), F80 (error), F82 (offline). */
export default function Bookings() {
  const { t } = useTheme(); const { t: tr, lang } = useI18n(); const ins = useSafeAreaInsets(); const dockPad = useDockInset();
  const [sess, setSess] = useState(getSession());
  const [ready, setReady] = useState(isSessionReady());
  const [rows, setRows] = useState<Booking[] | null>(null);
  const [fail, setFail] = useState<null | 'offline' | 'error'>(null);
  const [pulling, setPulling] = useState(false);
  const [tab, setTab] = useState<Tab>('upcoming');
  const [filter, setFilter] = useState<Filter>('all');
  useEffect(() => { setReady(isSessionReady()); return onSession((x) => { setSess(x); setReady(isSessionReady()); }); }, []);

  const load = () => {
    if (!sess?.token) return Promise.resolve();
    setFail(null);
    return listBookings(sess.token).then((r) => { setRows(r); void noteVisits(r); }).catch((e) => setFail(isOffline(e) ? 'offline' : 'error'));
  };
  const pull = () => { setPulling(true); void load().finally(() => setPulling(false)); };
  useEffect(() => { setRows(null); void load(); }, [sess?.token]); // eslint-disable-line react-hooks/exhaustive-deps
  // Book / cancel / reschedule anywhere, a push, the salon confirming: the list follows without a pull (light poll only while open).
  useLive(['bookings'], load, { poll: 45_000 });

  const today = useMemo(() => { const d = new Date(); d.setHours(0, 0, 0, 0); return d; }, []);
  const todayIso = isoDate(today);
  // One card per visit: the rows that share a visitId are folded into one.
  const list = useMemo(() => groupVisits(rows ?? []), [rows]);
  const upcoming = useMemo(() => list.filter((b) => !isCancelled(b) && !isPast(b, todayIso)).sort(byTime), [list, todayIso]);
  useEffect(() => { if (rows) setNavBadges({ bookings: upcoming.length }); }, [rows, upcoming.length]);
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

  if (!sess) return ready ? <Guest dockPad={dockPad} top={ins.top} /> : (
    <View style={{ flex: 1, backgroundColor: t.canvas, paddingTop: ins.top + 10, paddingHorizontal: 16 }}>
      <Text style={{ fontFamily: font.x, fontSize: 30, letterSpacing: -1, color: t.ink, paddingVertical: 8 }}>{tr('tabBookings')}</Text>
      <SkeletonCards />
    </View>
  );

  const laterRows = upcoming.slice(nextIsToday ? 0 : 1);
  const hasData = rows !== null && list.length > 0;
  const lastVisit = past.find((b) => !isCancelled(b));
  const cardBg = t.dark ? '#2a2340' : t.ink;
  type Item = { id: string; kind: 'row' | 'past'; b: Booking; month: string | null };
  const items: Item[] = !hasData ? [] : tab === 'upcoming' ? laterRows.map((b) => ({ id: b.id, kind: 'row' as const, b, month: null }))
    : pastShown.map((b, i) => { const m = monthName(parseIso(b.date)); return { id: b.id, kind: 'past' as const, b, month: i === 0 || monthName(parseIso(pastShown[i - 1].date)) !== m ? m : null }; });
  const header = (
    <>
      <Text style={{ fontFamily: font.x, fontSize: 30, letterSpacing: -1, color: t.ink, paddingVertical: 8 }}>{tr('tabBookings')}</Text>
      <View style={{ flexDirection: 'row', padding: 4, borderRadius: 999, backgroundColor: t.fill2 }}>
        {(['upcoming', 'past'] as Tab[]).map((k) => {
          const on = tab === k;
          return (
            <Pressable key={k} onPress={() => setTab(k)} accessibilityRole="tab" accessibilityState={{ selected: on }} style={{ flex: 1, height: 38, borderRadius: 999, alignItems: 'center', justifyContent: 'center', backgroundColor: on ? t.surface : 'transparent' }}>
              <Text style={{ fontFamily: font.b, fontSize: 14, color: on ? t.ink : t.muted }}>{k === 'upcoming' ? (rows ? `${tr('bkTabUpcoming')} · ${upcoming.length}` : tr('bkTabUpcoming')) : tr('bkTabPast')}</Text>
            </Pressable>
          );
        })}
      </View>

      {rows !== null && fail && <StaleBanner kind={fail} onRetry={load} />}
      {rows === null && !fail ? (
        <SkeletonCards />
      ) : rows === null ? (
        <ErrorBlock kind={fail!} onRetry={load} />
      ) : list.length === 0 ? (
        <Empty />
      ) : tab === 'upcoming' && upcoming.length === 0 ? (
        <UpcomingEmpty last={lastVisit} />
      ) : tab === 'upcoming' ? (
        <View style={{ marginTop: 16, gap: 10 }}>
          {next && nextIsToday && (
            <View style={{ borderRadius: 24, backgroundColor: cardBg, padding: 18, gap: 8 }}>
              <View style={{ position: 'absolute', right: 14, top: 14 }}>
                <Ring size={46} uri={staffAvatar} name={next.staffName ?? next.salonName} />
              </View>
              <Text style={{ fontFamily: font.s, fontSize: 13, color: '#cfc7e6' }}>{tr('bkTodayLeave')}</Text>
              <HeroTag b={next} />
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
          {fail === 'offline' && <Text style={{ fontFamily: font.s, fontSize: 13.5, lineHeight: 19, color: t.muted, textAlign: 'center', marginTop: 8 }}>{tr('bkOfflineS')}</Text>}
          {upcoming.slice(nextIsToday ? 0 : 1).length > 0 && <Text style={{ fontFamily: font.b, fontSize: 16, color: t.ink, marginTop: 10 }}>{tr('bkLater')}</Text>}
        </View>
      ) : past.length === 0 ? (
        <PastEmpty />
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
    <View style={{ flex: 1, backgroundColor: t.canvas }}>
    <MeshBg height={300} />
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
      refreshControl={<RefreshControl refreshing={pulling} onRefresh={pull} tintColor={t.violet} colors={[t.violet]} />}
      showsVerticalScrollIndicator={false}
      overScrollMode="never"
      style={{ flex: 1 }}
      contentContainerStyle={{ paddingTop: ins.top + 10, paddingHorizontal: 16, paddingBottom: dockPad }}
    />
    </View>
  );
}

/** Status pill on the dark "next visit" cards: a request still waiting for the salon must not look confirmed. */
function HeroTag({ b }: { b: Booking }) {
  const tag = bookingStatusTag(b);
  if (!tag.label) return null;
  return (
    <View style={{ alignSelf: 'flex-start', height: 24, paddingHorizontal: 10, borderRadius: 999, justifyContent: 'center', marginTop: 8, backgroundColor: tag.tone === 'wait' ? '#f2a516' : 'rgba(255,255,255,.16)' }}>
      <Text style={{ fontFamily: font.b, fontSize: 11.5, color: tag.tone === 'wait' ? '#1d1730' : '#fff' }}>{tag.label}</Text>
    </View>
  );
}

function NextCard({ b, days }: { b: Booking; days: number }) {
  const { t } = useTheme(); const { t: tr, lang } = useI18n();
  return (
    <View style={{ borderRadius: 24, backgroundColor: t.dark ? '#2a2340' : t.ink, padding: 18, marginTop: 6 }}>
      {/* The whole top of the card opens the booking (the buttons below keep their own actions). */}
      <Pressable noScale onPress={() => router.push(`/booking/${b.id}` as any)} accessibilityRole="button" accessibilityLabel={b.serviceName}>
        <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: 8 }}>
          <Text style={{ fontFamily: font.x, fontSize: 40, color: '#fff', letterSpacing: -1 }}>{`${days} ${tr('bkDaysUnit')}`}</Text>
          <Text style={{ fontFamily: font.s, fontSize: 15, color: '#cfc7e6' }}>{tr('bkLeft')}</Text>
        </View>
        <HeroTag b={b} />
        <Text numberOfLines={2} style={{ fontFamily: font.x, fontSize: 18, color: '#fff', marginTop: 10 }}>{b.serviceName}</Text>
        <Text numberOfLines={2} style={{ fontFamily: font.s, fontSize: 13.5, color: '#cfc7e6', marginTop: 4 }}>{`${dateLabel(b.date)} · ${b.time} · ${b.salonName}`}</Text>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: 12 }}>
          <Photo uri={b.coverUrl} name={b.salonName} w={92} style={{ width: 34, height: 34, borderRadius: 17 }} />
          <Text numberOfLines={2} style={{ flex: 1, minWidth: 0, fontFamily: font.s, fontSize: 12.5, color: '#fff' }}>{[b.staffName, b.price != null ? fmtPrice(b.price, b.priceType, b.priceMax, lang, b.currency) : null, tr('bkPayAtSalonShort')].filter(Boolean).join(' · ')}</Text>
          <Icon name="chev" size={16} color="#cfc7e6" />
        </View>
      </Pressable>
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
  const { t } = useTheme(); const { lang } = useI18n();
  const [combo, setCombo] = useState<string | null>(null);
  useEffect(() => { let live = true; packageTitle(b.salonId, b.packageId).then((n) => { if (live) setCombo(n); }); return () => { live = false; }; }, [b.salonId, b.packageId]);
  return (
    <Pressable onPress={() => router.push(`/booking/${b.id}` as any)} accessibilityRole="button" accessibilityLabel={b.serviceName} style={{ flexDirection: 'row', gap: 12, alignItems: 'center', backgroundColor: t.surface, borderRadius: 22, padding: 10, borderWidth: 1, borderColor: t.line }}>
      <Photo uri={b.coverUrl} name={b.salonName} w={160} style={{ width: 58, height: 58, borderRadius: 16, flexShrink: 0 }} />
      <View style={{ flex: 1, minWidth: 0 }}>
        <Text numberOfLines={2} style={{ fontFamily: font.b, fontSize: 14.5, color: t.ink }}>{combo ?? b.serviceName}</Text>
        <Text numberOfLines={2} style={{ fontFamily: font.s, fontSize: 12.5, color: t.muted, marginTop: 2 }}>{`${combo ? `${b.serviceName} · ` : ''}${dateLabel(b.date)} · ${b.endTime && b.parts ? `${b.time}–${b.endTime}` : b.time} · ${b.salonName}`}</Text>
        {b.parts && b.staffName ? <Text numberOfLines={1} style={{ fontFamily: font.s, fontSize: 12.5, color: t.muted, marginTop: 1 }}>{[b.staffName, b.price != null ? fmtPrice(b.price, b.priceType, b.priceMax, lang, b.currency) : null].filter(Boolean).join(' · ')}</Text> : null}
        {b.status.toUpperCase() === 'PENDING' && <Text style={{ fontFamily: font.b, fontSize: 12, color: t.vtext, marginTop: 2 }}>{bookingStatusTag(b).label}</Text>}
      </View>
      <Icon name="chev" size={18} color={t.ink3} />
    </Pressable>
  );
});

const PastCard = React.memo(function PastCard({ b }: { b: Booking }) {
  const { t } = useTheme(); const { t: tr, lang } = useI18n();
  const cancelled = isCancelled(b);
  return (
    <View style={{ backgroundColor: t.surface, borderRadius: 20, overflow: 'hidden', borderWidth: 1, borderColor: t.line, marginTop: 12 }}>
      <Pressable onPress={() => router.push(`/booking/${b.id}` as any)} accessibilityRole="button" style={{ height: 138 }}>
        <Photo uri={b.coverUrl} name={b.salonName} w={390} style={{ position: 'absolute', left: 0, right: 0, top: 0, bottom: 0, opacity: cancelled ? 0.85 : 1 }} />
        <LinearGradient colors={['rgba(29,23,48,0)', 'rgba(29,23,48,.75)']} locations={[0.4, 1]} style={{ position: 'absolute', left: 0, right: 0, top: 0, bottom: 0 }} />
        <View style={{ position: 'absolute', top: 10, left: 10, alignSelf: 'flex-start', backgroundColor: 'rgba(255,255,255,.92)', borderRadius: 999, paddingHorizontal: 9, height: 24, justifyContent: 'center' }}>
          <Text style={{ fontFamily: font.b, fontSize: 11.5, color: cancelled ? t.muted : '#1d1730' }}>{cancelled && /CANCEL/i.test(b.status) ? tr(b.cancelledBy === 'SALON' ? 'bkBySalon' : 'bkByCustomer') : bookingStatusTag(b).label}</Text>
        </View>
        <View style={{ position: 'absolute', left: 14, right: 14, bottom: 12 }}>
          <Text numberOfLines={2} style={{ fontFamily: font.b, fontSize: 17, letterSpacing: -0.2, color: '#fff' }}>{b.serviceName}</Text>
          <Text numberOfLines={1} style={{ fontFamily: font.s, fontSize: 12.5, color: '#fff' }}>{`${b.salonName} · ${dateLabel(b.date)}`}</Text>
        </View>
      </Pressable>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 12, paddingVertical: 10 }}>
        <Photo uri={null} name={b.staffName ?? b.salonName} w={60} style={{ width: 30, height: 30, borderRadius: 15 }} />
        <View style={{ flex: 1, minWidth: 0 }}>
          <Text numberOfLines={1} style={{ fontFamily: font.b, fontSize: 13.5, color: t.ink }}>{[b.staffName, b.price != null ? fmtPrice(b.price, b.priceType, b.priceMax, lang, b.currency) : null].filter(Boolean).join(' · ')}</Text>
          <Text style={{ fontFamily: font.s, fontSize: 12.5, color: t.muted }}>{cancelled ? b.time : tr('bkPayAtSalonShort')}</Text>
        </View>
        {!cancelled && !b.reviewed && !/NO_SHOW|PENDING/i.test(b.status) && <Button kind="soft" size="sm" label={tr('bkReview')} onPress={() => router.push(`/booking/${b.id}?sheet=review` as any)} />}
        <Button kind="ink" size="sm" label={tr('bkRebook')} onPress={() => router.push(`/book/${b.salonId}` as any)} />
      </View>
    </View>
  );
});

/** Open-now salons for the rails (api.showcase, no invented data). */
function useOpenNow() {
  const [salons, setSalons] = useState<Salon[]>([]);
  useEffect(() => { api.showcase(6).then(setSalons).catch(() => {}); }, []);
  return salons;
}

function OpenNowRail({ salons }: { salons: Salon[] }) {
  const { t } = useTheme(); const { t: tr, lang } = useI18n();
  const open = salons.filter((x) => x.openNow === true).slice(0, 5);
  if (open.length === 0) return null;
  return (
    <View style={{ marginTop: 18 }}>
      <Text style={{ fontFamily: font.x, fontSize: 17, color: t.ink, marginBottom: 10 }}>{tr('hOpenNow')}</Text>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginHorizontal: -16 }} contentContainerStyle={{ paddingHorizontal: 16, gap: 10 }}>
        {open.map((x) => (
          <Pressable key={x.id} onPress={() => router.push({ pathname: '/salon/[id]', params: { id: x.id } } as any)} accessibilityRole="button" accessibilityLabel={x.name} style={{ width: 132, height: 112, borderRadius: 16, overflow: 'hidden', backgroundColor: t.fill2 }}>
            <Photo uri={x.photos[0] ?? x.coverImageUrl} name={x.name} category={x.category} w={264} style={{ position: 'absolute', left: 0, right: 0, top: 0, bottom: 0 }} />
            <LinearGradient colors={['rgba(29,23,48,0)', 'rgba(29,23,48,.78)']} locations={[0.35, 1]} style={{ position: 'absolute', left: 0, right: 0, top: 0, bottom: 0 }} />
            <View style={{ position: 'absolute', left: 8, top: 8, height: 22, paddingHorizontal: 8, borderRadius: 11, backgroundColor: 'rgba(255,255,255,.92)', justifyContent: 'center' }}>
              <Text style={{ fontFamily: font.b, fontSize: 10.5, color: '#12704b' }}>{tr('bkOpenTag')}</Text>
            </View>
            <View style={{ position: 'absolute', left: 10, right: 10, bottom: 9 }}>
              <Text numberOfLines={1} style={{ fontFamily: font.b, fontSize: 14, color: '#fff' }}>{x.name}</Text>
              <Text numberOfLines={1} style={{ fontFamily: font.s, fontSize: 11.5, color: '#fff' }}>{x.city ?? ''}</Text>
            </View>
          </Pressable>))}
      </ScrollView>
    </View>
  );
}

/** F72 / W19: a fan of real salon photos (brand gradients when none), a headline, two CTAs, an open-now rail and a first-booking nudge. */
function Empty() {
  const { t } = useTheme(); const { t: tr, lang } = useI18n();
  const salons = useOpenNow();
  const fan = [0, 1, 2].map((i) => salons[i] ?? null);
  const names = ['booqi', 'salon', 'look'];
  return (
    <View style={{ marginTop: 6 }}>
      <View style={{ height: 172 }}>
        <Tile left={30} top={22} w={100} h={128} rotate="-7deg" s={fan[0]} name={names[0]} />
        <Tile left={130} top={6} w={104} h={138} rotate="3deg" z={2} s={fan[1]} name={names[1]} />
        <Tile left={236} top={28} w={92} h={118} rotate="8deg" s={fan[2]} name={names[2]} />
      </View>
      <View style={{ alignItems: 'center', marginTop: 4 }}>
        <Text style={{ fontFamily: font.x, fontSize: 22, letterSpacing: -0.4, color: t.ink }}>{tr('bkEmptyTitle')}</Text>
        <Text style={{ fontFamily: font.s, fontSize: 14.5, color: t.muted, textAlign: 'center', marginTop: 4 }}>{tr('bkEmptyText')}</Text>
      </View>
      <View style={{ flexDirection: 'row', gap: 8, marginTop: 14 }}>
        <Button label={tr('bkDiscover')} onPress={() => router.navigate('/search')} style={{ flex: 1.15, paddingHorizontal: 14 }} />
        <Button kind="outline" label={tr('bkSeeLooks')} onPress={() => router.navigate('/looks')} style={{ flex: 1, paddingHorizontal: 14 }} />
      </View>
      <OpenNowRail salons={salons} />
      <View style={{ flexDirection: 'row', gap: 12, alignItems: 'center', marginTop: 14, padding: 12, borderRadius: 18, backgroundColor: t.vsoft }}>
        <View style={{ width: 34, height: 34, borderRadius: 12, backgroundColor: t.surface, alignItems: 'center', justifyContent: 'center' }}><Icon name="check" size={18} color={t.vtext} /></View>
        <View style={{ flex: 1 }}>
          <Text style={{ fontFamily: font.b, fontSize: 14, color: t.ink }}>{tr('bkNudgeT')}</Text>
          <Text style={{ fontFamily: font.s, fontSize: 12.5, lineHeight: 17, color: t.muted }}>{tr('bkNudgeS')}</Text>
        </View>
      </View>
    </View>
  );
}

function InfoCard({ icon, title, text }: { icon: string; title: string; text: string }) {
  const { t } = useTheme();
  return (
    <View style={{ flexDirection: 'row', gap: 14, alignItems: 'center', marginTop: 16, padding: 16, borderRadius: 22, backgroundColor: t.surface, borderWidth: 1, borderColor: t.line }}>
      <View style={{ width: 48, height: 48, borderRadius: 16, backgroundColor: t.vsoft, alignItems: 'center', justifyContent: 'center' }}><Icon name={icon} size={24} color={t.vtext} /></View>
      <View style={{ flex: 1 }}>
        <Text style={{ fontFamily: font.x, fontSize: 16, color: t.ink }}>{title}</Text>
        <Text style={{ fontFamily: font.s, fontSize: 13.5, lineHeight: 18, color: t.muted }}>{text}</Text>
      </View>
    </View>
  );
}

/** F74: the upcoming tab is empty but there are past visits: a compact card, a rebook row for the last salon, discover, open-now. */
function UpcomingEmpty({ last }: { last?: Booking }) {
  const { t } = useTheme(); const { t: tr, lang } = useI18n();
  const salons = useOpenNow();
  return (
    <View>
      <InfoCard icon="cal" title={tr('bkUpEmptyT')} text={tr('bkUpEmptyS')} />
      {last && (
        <>
          <Text style={{ fontFamily: font.x, fontSize: 17, color: t.ink, marginTop: 20, marginBottom: 10 }}>{tr('bkRebookH')}</Text>
          <View style={{ flexDirection: 'row', gap: 12, alignItems: 'center', padding: 10, borderRadius: 22, backgroundColor: t.surface, borderWidth: 1, borderColor: t.line }}>
            <Photo uri={last.coverUrl} name={last.salonName} w={160} style={{ width: 52, height: 52, borderRadius: 16 }} />
            <View style={{ flex: 1, minWidth: 0 }}>
              <Text numberOfLines={1} style={{ fontFamily: font.b, fontSize: 14.5, color: t.ink }}>{last.salonName}</Text>
              <Text numberOfLines={2} style={{ fontFamily: font.s, fontSize: 12.5, lineHeight: 16, color: t.muted }}>{`${fill(tr('bkLastVisit'), { d: dateLabel(last.date) })} · ${last.serviceName}`}</Text>
            </View>
            <Button kind="soft" size="md" label={tr('bkRebookBtn')} onPress={() => router.push(`/book/${last.salonId}` as any)} />
          </View>
        </>
      )}
      <Button kind="outline" label={tr('bkDiscover')} onPress={() => router.navigate('/search')} style={{ width: '100%', marginTop: 14 }} />
      <OpenNowRail salons={salons} />
    </View>
  );
}

/** F76: no past visits yet. Short text only. */
function PastEmpty() {
  const { t: tr, lang } = useI18n();
  return <InfoCard icon="clock" title={tr('bkPastEmptyT')} text={tr('bkPastEmptyS')} />;
}

/** F78: same sizes as the real cards (200 and 70, r 28 and 22) so nothing jumps. */
function SkeletonCards() {
  return <View style={{ marginTop: 16, gap: 12 }}><Skeleton w="100%" h={200} r={28} /><Skeleton w="100%" h={70} r={22} /><Skeleton w="100%" h={70} r={22} style={{ opacity: 0.7 }} /></View>;
}

/** F80 error / F82 offline, when there is nothing to show yet. */
function ErrorBlock({ kind, onRetry }: { kind: 'offline' | 'error'; onRetry: () => void }) {
  const { t } = useTheme(); const { t: tr, lang } = useI18n();
  return (
    <View style={{ alignItems: 'center', marginTop: 70, paddingHorizontal: 18 }}>
      <View style={{ width: 72, height: 72, borderRadius: 36, backgroundColor: t.vsoft, alignItems: 'center', justifyContent: 'center' }}><Icon name={kind === 'offline' ? 'wifioff' : 'refresh'} size={30} color={t.vtext} /></View>
      <Text style={{ fontFamily: font.x, fontSize: 22, letterSpacing: -0.4, color: t.ink, marginTop: 18, textAlign: 'center' }}>{kind === 'offline' ? tr('bkOffline') : tr('bkErrT')}</Text>
      <Text style={{ fontFamily: font.s, fontSize: 14.5, lineHeight: 20, color: t.muted, textAlign: 'center', marginTop: 6 }}>{kind === 'offline' ? tr('bkOfflineS') : tr('bkErrS')}</Text>
      <Button label={tr('bkRetry')} onPress={onRetry} style={{ marginTop: 20, paddingHorizontal: 28 }} />
      <Text style={{ fontFamily: font.s, fontSize: 12.5, color: t.muted, textAlign: 'center', marginTop: 14 }}>{tr('bkPullHint')}</Text>
    </View>
  );
}

/** F82: last loaded data stays on screen; a pill says why it may be stale. */
function StaleBanner({ kind, onRetry }: { kind: 'offline' | 'error'; onRetry: () => void }) {
  const { t } = useTheme(); const { t: tr, lang } = useI18n();
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, height: 40, paddingHorizontal: 14, borderRadius: 999, backgroundColor: t.dark ? '#2a2340' : t.ink, marginTop: 8 }}>
      <Icon name={kind === 'offline' ? 'wifioff' : 'refresh'} size={18} color="#ffc2cf" />
      <Text style={{ flex: 1, fontFamily: font.b, fontSize: 13, color: '#fff' }}>{kind === 'offline' ? tr('bkOffline') : tr('bkErrT')}</Text>
      <Pressable onPress={onRetry} accessibilityRole="button" hitSlop={8}><Text style={{ fontFamily: font.b, fontSize: 13, color: '#cdbfff' }}>{tr('bkRetry')}</Text></Pressable>
    </View>
  );
}

/** F70: signed out. No list, no private API call: a ghost preview of the next-visit card, three benefits, sign in (returns here), sign up, browse. */
function Guest({ dockPad, top }: { dockPad: number; top: number }) {
  const { t } = useTheme(); const { t: tr, lang } = useI18n(); const feat = useFeatures();
  const [busy, setBusy] = useState(false);
  const fade = t.dark ? 'rgba(20,17,29,0)' : 'rgba(251,247,242,0)';
  const ben = (icon: string, bg: string, fg: string, h: string, p: string) => (
    <View key={h} style={{ flexDirection: 'row', gap: 12, alignItems: 'center', paddingVertical: 8 }}>
      <View style={{ width: 44, height: 44, borderRadius: 14, backgroundColor: bg, alignItems: 'center', justifyContent: 'center' }}><Icon name={icon} size={22} color={fg} /></View>
      <View style={{ flex: 1 }}><Text style={{ fontFamily: font.b, fontSize: 14.5, color: t.ink }}>{h}</Text><Text style={{ fontFamily: font.s, fontSize: 12.5, lineHeight: 17, color: t.muted }}>{p}</Text></View>
    </View>
  );
  const bar = (w: string, mt: number) => <View style={{ width: w as any, height: 11, borderRadius: 6, backgroundColor: t.fill2, marginTop: mt }} />;
  return (
    <View style={{ flex: 1, backgroundColor: t.canvas }}>
      <MeshBg height={300} />
      <ScrollView
        refreshControl={<RefreshControl refreshing={busy} onRefresh={() => { setBusy(true); void loadSession().finally(() => setBusy(false)); }} tintColor={t.violet} colors={[t.violet]} />}
        showsVerticalScrollIndicator={false} overScrollMode="never"
        contentContainerStyle={{ paddingTop: top + 10, paddingHorizontal: 16, paddingBottom: dockPad }}>
        <Text style={{ fontFamily: font.x, fontSize: 30, letterSpacing: -1, color: t.ink, paddingVertical: 8 }}>{tr('tabBookings')}</Text>
        <Text style={{ fontFamily: font.x, fontSize: 26, letterSpacing: -0.8, lineHeight: 30, color: t.ink, marginTop: 2 }}>{tr('bkGuestH')}</Text>
        <Text style={{ fontFamily: font.s, fontSize: 14.5, lineHeight: 20, color: t.muted, marginTop: 8 }}>{tr('bkGuestP')}</Text>
        <View accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={{ marginTop: 16, height: 138, borderRadius: 24, borderWidth: 1.5, borderStyle: 'dashed', borderColor: 'rgba(91,63,214,.35)', backgroundColor: t.surface, padding: 16, overflow: 'hidden' }}>
          <View style={{ position: 'absolute', right: 14, top: 14, height: 24, paddingHorizontal: 9, borderRadius: 12, backgroundColor: t.fill2, justifyContent: 'center' }}><Text style={{ fontFamily: font.b, fontSize: 11.5, color: t.muted }}>{tr('bkGhostTag')}</Text></View>
          <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: 8 }}>
            <Text style={{ fontFamily: font.x, fontSize: 40, letterSpacing: -1.6, color: t.ink, opacity: 0.38 }}>{`3 ${tr('bkDaysUnit')}`}</Text>
            <Text style={{ fontFamily: font.s, fontSize: 15, color: t.muted }}>{tr('bkLeft')}</Text>
          </View>
          {bar('62%', 12)}{bar('44%', 7)}
          <View style={{ flexDirection: 'row', gap: 8, marginTop: 16 }}>{[0, 1, 2].map((i) => <View key={i} style={{ flex: 1, height: 36, borderRadius: 18, backgroundColor: t.fill2 }} />)}</View>
          <LinearGradient pointerEvents="none" colors={[fade, t.canvas]} locations={[0.55, 1]} style={{ position: 'absolute', left: 0, right: 0, top: 0, bottom: 0 }} />
        </View>
        <View style={{ marginTop: 6 }}>
          {ben('bell', t.vsoft, t.vtext, tr('bkBenRemT'), tr('bkBenRemS'))}
          {ben('route', t.gsoft, t.gink, tr('bkBenRouteT'), tr('bkBenRouteS'))}
          {ben('cal', t.dark ? 'rgba(251,200,120,.18)' : '#fbecd6', t.dark ? '#f3c377' : '#8a5a00', tr('bkBenMoveT'), tr('bkBenMoveS'))}
        </View>
        <View style={{ marginTop: 12, gap: 8 }}>
          <Button label={tr('signIn')} onPress={() => router.push('/auth?next=%2Fbookings' as any)} style={{ width: '100%' }} />
          {feat?.customerSignupsOpen ? <Button kind="outline" label={tr('bkSignUp')} onPress={() => router.push('/auth/signup?next=%2Fbookings' as any)} style={{ width: '100%' }} /> : null}
        </View>
        <Pressable onPress={() => router.navigate('/search')} accessibilityRole="link" style={{ minHeight: 44, alignItems: 'center', justifyContent: 'center', marginTop: 4 }}>
          <Text style={{ fontFamily: font.b, fontSize: 15, color: t.vtext }}>{tr('bkBrowse')}</Text>
        </Pressable>
      </ScrollView>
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
