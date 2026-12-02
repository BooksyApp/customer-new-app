import { useDockInset } from '@/lib/dock';
import { setNavBadges } from '@/lib/nav-badges';
import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { ScrollView, View } from 'react-native';
import { router, useFocusEffect } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Pressable } from '@/components/Pressable';
import { Text } from '@/components/Text';
import { Icon } from '@/components/Icon';
import { Button, MeshBg, Photo, Ring } from '@/components/ui';
import { Group, HSec, Row, useSession } from '@/components/acct';
import { useTheme } from '@/theme/ThemeContext';
import { useI18n } from '@/i18n';
import { cardShadow, circShadow, font, photoShadow } from '@/theme/tokens';
import { api } from '@/lib/api';
import { signOut } from '@/lib/push';
import * as A from '@/lib/api-account';
import { listBookings, type Booking } from '@/lib/api-booking';
import { monthName } from '@/components/booking-ui';
import { money } from '@/lib/format';

const Tile = ({ uri, name, style }: { uri: string | null; name: string; style: any }) => {
  const { t } = useTheme();
  return <View style={[{ borderRadius: 24, borderWidth: 4, borderColor: t.dark ? t.canvas : '#fff', overflow: 'hidden', position: 'absolute' }, photoShadow as any, style]}><Photo uri={uri} name={name} w={240} style={{ flex: 1 }} /></View>;
};

/** F12 (signed in) and F31 (guest). */
export default function Me() {
  const { t } = useTheme(); const { t: tr, lang } = useI18n(); const ins = useSafeAreaInsets(); const dockPad = useDockInset(); const s = useSession(); const feat = A.useFeatures();
  const tk = s?.token ?? null;
  const [prof, setProf] = useState<A.Profile | null>(null);
  const [bookings, setBookings] = useState<Booking[]>([]);
  const [saved, setSaved] = useState<A.SavedSalon[] | null>(null);
  const [looks, setLooks] = useState<Awaited<ReturnType<typeof A.savedLooks>> | null>(null);
  const [wallet, setWallet] = useState<A.Wallet | null>(null);
  const [unread, setUnread] = useState(0);
  const [cover, setCover] = useState<{ url: string | null; name: string }[]>([]);

  useFocusEffect(useCallback(() => {
    if (!tk) return;
    A.profile(tk).then(setProf).catch(() => {});
    listBookings(tk).then(setBookings).catch(() => {});
    A.favorites(tk).then(setSaved).catch(() => setSaved([]));
    A.savedLooks(tk).then(setLooks).catch(() => setLooks([]));
    A.wallet(tk).then(setWallet).catch(() => setWallet(null));
    A.msg.unread(tk).then((n) => { setUnread(n); setNavBadges({ me: Number(n) || 0 }); });
  }, [tk]));
  useEffect(() => { if (!tk) { setProf(null); setNavBadges({ me: 0, bookings: 0 }); } }, [tk]);
  useEffect(() => { if (!tk) api.showcase(6).then((r) => setCover(r.map((x) => ({ url: x.coverImageUrl ?? x.photos[0] ?? null, name: x.name })))); }, [tk]);

  const stats = useMemo(() => {
    const done = bookings.filter((b) => !b.status.toUpperCase().includes('CANCEL'));
    return { visits: done.length, salons: new Set(done.map((b) => b.salonId)).size };
  }, [bookings]);
  const go = (p: string) => router.push(p as any);
  const langName = { az: 'Azərbaycan', en: 'English', ru: 'Русский' }[lang];
  const gear = (
    <Pressable onPress={() => go('/account/settings')} accessibilityRole="button" accessibilityLabel={tr('acSettings')} style={[{ position: 'absolute', top: ins.top + 4, right: 16, width: 40, height: 40, borderRadius: 20, backgroundColor: t.surface, alignItems: 'center', justifyContent: 'center', zIndex: 5 }, circShadow as any]}>
      <Icon name="gear" size={20} color={t.ink} />
    </Pressable>
  );

  if (!s) {
    const c = [cover[0], cover[1], cover[2]];
    return (
      <View style={{ flex: 1, backgroundColor: t.canvas }}>
        <MeshBg height={300} />
        <ScrollView contentContainerStyle={{ paddingTop: ins.top + 54, paddingHorizontal: 16, paddingBottom: dockPad }} showsVerticalScrollIndicator={false}>
          <View style={{ height: 212 }}>
            <Tile uri={c[0]?.url ?? null} name={c[0]?.name ?? 'b'} style={{ left: 30, top: 30, width: 104, height: 136, transform: [{ rotate: '-8deg' }] }} />
            <Tile uri={c[1]?.url ?? null} name={c[1]?.name ?? 'o'} style={{ left: 128, top: 10, width: 116, height: 156, transform: [{ rotate: '2deg' }], zIndex: 2 }} />
            <Tile uri={c[2]?.url ?? null} name={c[2]?.name ?? 'q'} style={{ left: 236, top: 40, width: 100, height: 128, transform: [{ rotate: '9deg' }] }} />
          </View>
          <Text style={{ textAlign: 'center', fontFamily: font.x, fontSize: 26, letterSpacing: -0.8, lineHeight: 30, color: t.ink }}>{tr('acGuestTitle')}</Text>
          <View style={{ marginTop: 12 }}>
            {([['cal', 'acGuestB1', t.dark ? t.vsoft : '#ece6ff', t.vtext], ['heart', 'acGuestB2', t.dark ? t.gsoft : '#ffe4ea', t.gink], ['gift', 'acGuestB3', t.dark ? 'rgba(138,90,0,.3)' : '#fbecd6', t.dark ? '#ffcf8a' : '#8a5a00']] as const).filter(([, k]) => k !== 'acGuestB3' || !!feat?.flag('gift_cards')).map(([ic, k, bg, fg]) => (
              <View key={k} style={{ flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 10 }}>
                <View style={{ width: 44, height: 44, borderRadius: 14, backgroundColor: bg, alignItems: 'center', justifyContent: 'center' }}><Icon name={ic} size={20} color={fg} /></View>
                <View style={{ flex: 1 }}><Text style={{ fontFamily: font.b, fontSize: 14.5, color: t.ink }}>{tr(k)}</Text><Text style={{ fontFamily: font.s, fontSize: 12.5, lineHeight: 17, color: t.muted }}>{tr(k + 's')}</Text></View>
              </View>
            ))}
          </View>
          <View style={{ flexDirection: 'row', gap: 8, marginTop: 10 }}>
            <Button label={tr('signIn')} onPress={() => go('/auth')} style={{ flex: 1, paddingHorizontal: 0 }} />
            {feat?.customerSignupsOpen ? <Button label={tr('signUp')} kind="outline" onPress={() => go('/auth/signup')} style={{ flex: 1, paddingHorizontal: 0 }} /> : null}
          </View>
          <Group style={{ marginTop: 14 }}>
            <Row icon="globe" label={tr('acLanguage')} value={langName} onPress={() => go('/account/settings')} />
            <Row icon="help" label={tr('acSupport')} onPress={() => go('/account/support')} />
          </Group>
        </ScrollView>
        {gear}
      </View>
    );
  }

  const name = prof?.fullName || s.name || s.email;
  const since = prof?.createdAt ? new Date(prof.createdAt) : null;
  const gift = !feat?.flag('gift_cards') ? null : wallet?.giftCards.find((g) => (g.status ?? 'ACTIVE').toUpperCase() === 'ACTIVE' && g.balance > 0) ?? null;
  const cell = (n: number, l: string) => (
    <View key={l} style={[{ flex: 1, backgroundColor: t.surface, borderRadius: 16, paddingVertical: 10, alignItems: 'center' }, cardShadow as any]}>
      <Text style={{ fontFamily: font.x, fontSize: 20, color: t.ink }}>{n}</Text><Text style={{ fontFamily: font.s, fontSize: 12, color: t.muted }}>{l}</Text>
    </View>
  );
  return (
    <View style={{ flex: 1, backgroundColor: t.canvas }}>
      <MeshBg height={300} />
      <ScrollView contentContainerStyle={{ paddingTop: ins.top + 54 + 30, paddingHorizontal: 16, paddingBottom: dockPad }} showsVerticalScrollIndicator={false}>
        <Pressable onPress={() => go('/account/personal')} accessibilityRole="button" accessibilityLabel={tr('acPersonal')} noScale style={{ alignItems: 'center' }}>
          <Ring size={90} uri={prof?.photoUrl} name={name} />
          <Text style={{ fontFamily: font.x, fontSize: 22, letterSpacing: -0.4, color: t.ink, marginTop: 10 }} numberOfLines={1}>{name}</Text>
          {since ? <Text style={{ fontFamily: font.s, fontSize: 13, color: t.dark ? t.muted : '#4a4262' }}>{tr('acSince').replace('{m}', monthName(since)).replace('{y}', String(since.getFullYear()))}</Text> : null}
        </Pressable>
        <View style={{ flexDirection: 'row', gap: 8, marginTop: 16 }}>{[cell(stats.visits, tr('acStatVisits')), cell(stats.salons, tr('acStatSalons')), cell(saved?.length ?? 0, tr('acStatSaved'))]}</View>

        {looks && looks.length > 0 && (
          <View style={{ marginTop: 18 }}>
            <HSec title={tr('acSavedLooks')} action={tr('acSeeAll')} onAction={() => go('/account/saved?tab=looks')} />
            <View style={{ flexDirection: 'row', gap: 6 }}>
              {looks.slice(0, 3).map((l) => <Pressable key={l.id} onPress={() => go('/account/saved?tab=looks')} style={{ flex: 1 }}><Photo uri={l.photoUrl} name={l.title ?? l.salonName} w={240} style={{ height: 92, borderRadius: 12 }} /></Pressable>)}
              {Array.from({ length: Math.max(0, 3 - looks.length) }).map((_, i) => <View key={`e${i}`} style={{ flex: 1 }} />)}
            </View>
          </View>
        )}

        {gift ? (
          <View style={{ marginTop: 18 }}>
            <HSec title={tr('acGifts')} />
            <Pressable onPress={() => go('/account/gifts')} accessibilityRole="button" style={{ flexDirection: 'row', alignItems: 'center', gap: 12, borderRadius: 20, padding: 14, backgroundColor: '#1d1730', overflow: 'hidden' }}>
              <View pointerEvents="none" style={{ position: 'absolute', right: -60, top: -80, width: 180, height: 180, borderRadius: 90, experimental_backgroundImage: 'radial-gradient(closest-side, rgba(111,82,237,.9), rgba(111,82,237,0))' } as any} />
              <View style={{ width: 44, height: 44, borderRadius: 14, backgroundColor: '#ece6ff', alignItems: 'center', justifyContent: 'center' }}><Icon name="gift" size={20} color="#1d1730" /></View>
              <View style={{ flex: 1 }}><Text style={{ fontFamily: font.b, fontSize: 14.5, color: '#fff' }} numberOfLines={1}>{gift.businessName ?? tr('acGifts')}</Text><Text style={{ fontFamily: font.s, fontSize: 12.5, lineHeight: 17, color: '#cfc7e6' }}>{tr('acOnlySalon')}</Text></View>
              <Text style={{ fontFamily: font.x, fontSize: 22, color: '#fff' }}>{money(gift.balance, gift.currency)}</Text>
            </Pressable>
          </View>
        ) : wallet && wallet.totalPoints > 0 && feat?.flag('loyalty_cards') ? (
          <Group style={{ marginTop: 18 }}><Row icon="spark" label={tr('acPoints')} value={`${wallet.totalPoints} ${tr('acPointsAt')}`} onPress={() => go('/account/loyalty')} /></Group>
        ) : null}

        <Group style={{ marginTop: 12 }}>
          <Row icon="user" label={tr('acPersonal')} onPress={() => go('/account/personal')} />
          <Row icon="heart" label={tr('acSaved')} value={saved ? String(saved.length) : undefined} onPress={() => go('/account/saved')} />
          <Row icon="chat" label={tr('acMessages')} badge={unread} onPress={() => go('/account/messages')} />
          {feat?.flag('gift_cards') && <Row icon="gift" label={tr('acGifts')} onPress={() => go('/account/gifts')} />}
          {feat?.flag('loyalty_cards') && <Row icon="crown" label={tr('acPoints')} onPress={() => go('/account/loyalty')} />}
          {feat?.flag('platform_referral') && <Row icon="users" label={tr('acInvite')} onPress={() => go('/account/invite')} />}
          <Row icon="cash" label={tr('acPayments')} onPress={() => go('/account/payments')} />
        </Group>
        <Group style={{ marginTop: 12 }}>
          <Row icon="globe" label={tr('acLanguage')} value={langName} onPress={() => go('/account/settings')} />
          <Row icon="gear" label={tr('acSettings')} onPress={() => go('/account/settings')} />
          <Row icon="help" label={tr('acSupport')} onPress={() => go('/account/support')} />
          <Row icon="out" label={tr('acSignOut')} danger onPress={() => { void signOut(); }} />
        </Group>
      </ScrollView>
      {gear}
    </View>
  );
}
