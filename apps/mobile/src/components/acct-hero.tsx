import React, { useEffect, useState } from 'react';
import { View, useWindowDimensions } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { Pressable } from '@/components/Pressable';
import { Text } from '@/components/Text';
import { Icon } from '@/components/Icon';
import { Wordmark } from '@/components/Wordmark';
import { Button, Photo, Ring } from '@/components/ui';
import { useTheme } from '@/theme/ThemeContext';
import { useI18n } from '@/i18n';
import { cardShadow, font, photoShadow } from '@/theme/tokens';
import { api, type Salon } from '@/lib/api';
import * as A from '@/lib/api-account';

/**
 * Premium hero states of Mesajlar, Ödənişlər, Hədiyyə kartları and Bildirişlər (artifact F87-F93).
 * Every hero is a 393pt-wide stage (artifact coordinates) scaled down on narrower phones; the stage is decorative and hidden from screen readers.
 * No page chrome here (the screens wrap these in <Page>), so this file never imports acct.tsx.
 */

const STAGE_W = 393;
type S = Salon | null;
const pic = (s?: S) => (s ? (s.photos[0] ?? s.coverImageUrl) : null);

/** Real showcase salons for the photos; empty until loaded (Photo then paints its gradient fallback). */
export function useShowcase(n = 8, on = true) {
  const [salons, setSalons] = useState<Salon[]>([]);
  useEffect(() => { if (!on) return; let live = true; api.showcase(n).then((r) => live && setSalons(r)).catch(() => {}); return () => { live = false; }; }, [n, on]);
  return salons;
}

/** Salons that really sell gift cards online right now (per-salon online-sales flag); empty when online sales are off. */
export function useGiftSalons(salons: Salon[]) {
  const [rows, setRows] = useState<Salon[]>([]);
  const key = salons.map((s) => s.id).join(',');
  useEffect(() => {
    if (!salons.length) return; let live = true;
    Promise.all(salons.slice(0, 6).map((s) => A.onlineSales(s.id).then((o) => (o.enabled && o.giftCards.enabled ? s : null)).catch(() => null)))
      .then((r) => live && setRows(r.filter((x): x is Salon => !!x)));
    return () => { live = false; };
  }, [key]); // eslint-disable-line react-hooks/exhaustive-deps
  return rows;
}

/** Full-bleed stage: children use artifact coordinates (393 wide); scales down below 393. */
function Stage({ h, children }: { h: number; children: React.ReactNode }) {
  const { width } = useWindowDimensions();
  const k = Math.min(1, width / STAGE_W);
  return (
    <View accessibilityElementsHidden importantForAccessibility="no-hide-descendants" pointerEvents="none" style={{ height: h * k, marginHorizontal: -16, overflow: 'visible' }}>
      <View style={{ position: 'absolute', top: 0, left: (width - STAGE_W) / 2, width: STAGE_W, height: h, transform: [{ scale: k }], transformOrigin: 'center top' } as any}>{children}</View>
    </View>
  );
}

/** Soft mesh blob (the artifact's blurred blobs) as a radial gradient that fades to transparent. */
function Blob({ x, y, w, h, c }: { x: number; y: number; w: number; h: number; c: string }) {
  const { t } = useTheme();
  return <View pointerEvents="none" style={{ position: 'absolute', left: x, top: y, width: w, height: h, opacity: t.dark ? 0.4 : 1, experimental_backgroundImage: `radial-gradient(closest-side, ${c}, rgba(255,255,255,0))` } as any} />;
}
const LILAC = 'rgba(216,204,255,.95)', BLUSH = 'rgba(255,194,207,.85)', SAND = 'rgba(255,217,161,.6)';

function Av({ s, size, name }: { s: S; size: number; name: string }) {
  return <Ring size={size - 6} uri={pic(s)} name={s?.name ?? name} />;
}

function PhotoCard({ s, name, style, children }: { s: S; name: string; style: any; children?: React.ReactNode }) {
  const { t } = useTheme();
  return (
    <View style={[{ position: 'absolute', borderRadius: 28, borderWidth: 4, borderColor: t.dark ? t.canvas : '#fff', overflow: 'hidden', backgroundColor: t.fill2 }, photoShadow as any, style]}>
      <Photo uri={pic(s)} name={s?.name ?? name} category={s?.category} w={700} style={{ width: '100%', height: '100%' }} />
      {children}
    </View>
  );
}

function SampleTag({ x, y }: { x: number; y: number }) {
  const { t } = useTheme(); const { t: tr } = useI18n();
  return <View style={{ position: 'absolute', left: x, top: y, zIndex: 6, height: 26, paddingHorizontal: 11, borderRadius: 13, backgroundColor: t.dark ? t.fill2 : 'rgba(239,232,223,.95)', justifyContent: 'center' }}><Text style={{ fontFamily: font.b, fontSize: 12, color: t.muted }}>{tr('hxSample')}</Text></View>;
}

/** Headline + support text. */
function Head({ h, p }: { h: string; p?: string }) {
  const { t } = useTheme();
  return (
    <View style={{ alignItems: 'center', marginTop: 6 }}>
      <Text accessibilityRole="header" style={{ fontFamily: font.x, fontSize: 22, letterSpacing: -0.4, lineHeight: 27, color: t.ink, textAlign: 'center' }}>{h}</Text>
      {p ? <Text style={{ fontFamily: font.m, fontSize: 14.5, lineHeight: 20, color: t.muted, textAlign: 'center', marginTop: 6, paddingHorizontal: 8 }}>{p}</Text> : null}
    </View>
  );
}

function Benefit({ icon, tone, title, text }: { icon: string; tone: 'v' | 'g' | 'a'; title: string; text: string }) {
  const { t } = useTheme();
  const bg = tone === 'v' ? t.vsoft : tone === 'g' ? t.gsoft : (t.dark ? 'rgba(255,181,71,.18)' : '#fbecd6');
  const fg = tone === 'v' ? t.vtext : tone === 'g' ? t.gink : (t.dark ? '#ffd18a' : '#8a5a00');
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 7 }}>
      <View style={{ width: 40, height: 40, borderRadius: 13, backgroundColor: bg, alignItems: 'center', justifyContent: 'center' }}><Icon name={icon} size={20} color={fg} /></View>
      <View style={{ flex: 1 }}>
        <Text style={{ fontFamily: font.x, fontSize: 14, color: t.ink }}>{title}</Text>
        <Text style={{ fontFamily: font.s, fontSize: 12.5, lineHeight: 17, color: t.muted }}>{text}</Text>
      </View>
    </View>
  );
}

/** Rounded info card with an aura icon tile (the honest pay-at-salon card, the tip rows). */
export function InfoCard({ icon, title, text, tint }: { icon: string; title: string; text: string; tint?: boolean }) {
  const { t } = useTheme();
  return (
    <View style={[{ flexDirection: 'row', alignItems: 'center', gap: 13, marginTop: 14, padding: tint ? 12 : 14, borderRadius: tint ? 18 : 22, backgroundColor: tint ? t.vsoft : t.surface }, tint ? null : (cardShadow as any)]}>
      <View style={{ width: tint ? 34 : 46, height: tint ? 34 : 46, borderRadius: tint ? 12 : 15, backgroundColor: tint ? t.surface : t.vsoft, alignItems: 'center', justifyContent: 'center' }}><Icon name={icon} size={tint ? 18 : 23} color={t.vtext} /></View>
      <View style={{ flex: 1 }}>
        <Text style={{ fontFamily: font.x, fontSize: tint ? 14 : 15, color: t.ink }}>{title}</Text>
        <Text style={{ fontFamily: font.m, fontSize: 12.5, lineHeight: 17, color: t.muted }}>{text}</Text>
      </View>
    </View>
  );
}

function AuthButtons({ onIn, onUp }: { onIn: () => void; onUp: () => void }) {
  const { t: tr } = useI18n();
  return <View style={{ marginTop: 16, gap: 8 }}><Button label={tr('signIn')} onPress={onIn} style={{ width: '100%' }} />{A.useFeatures()?.customerSignupsOpen ? <Button kind="outline" label={tr('signUp')} onPress={onUp} style={{ width: '100%' }} /> : null}</View>;
}

/* ---------- Mesajlar ---------- */
function ChatGuestHero({ salons }: { salons: Salon[] }) {
  const { t } = useTheme(); const { t: tr } = useI18n();
  const a = salons[0] ?? null; const b = salons[1] ?? null;
  return (
    <Stage h={284}>
      <Blob x={-40} y={30} w={240} h={200} c={LILAC} /><Blob x={230} y={0} w={220} h={200} c={BLUSH} /><Blob x={140} y={170} w={220} h={120} c={SAND} />
      <PhotoCard s={b} name="booqi" style={{ left: 30, top: 10, width: 333, height: 176, transform: [{ rotate: '-2deg' }] }}>
        <LinearGradient colors={['rgba(29,23,48,0)', 'rgba(29,23,48,.55)']} locations={[0.3, 1]} style={{ position: 'absolute', inset: 0 } as any} />
      </PhotoCard>
      <SampleTag x={300} y={24} />
      <View style={[{ position: 'absolute', left: 38, top: 108, width: 238, padding: 12, borderRadius: 22, backgroundColor: t.surface, zIndex: 4 }, photoShadow as any]}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
          <Av s={a} size={40} name="booqi" />
          <View style={{ flex: 1 }}>
            <Text numberOfLines={1} style={{ fontFamily: font.x, fontSize: 13.5, color: t.ink }}>{a?.name ?? 'booqi'}</Text>
            <Text numberOfLines={1} style={{ fontFamily: font.s, fontSize: 11.5, color: t.muted }}>{a?.city ?? tr('hxSampleSub')}</Text>
          </View>
        </View>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 7, marginTop: 10, paddingVertical: 8, paddingHorizontal: 11, borderRadius: 14, backgroundColor: t.oksoft }}>
          <Icon name="check" size={15} color={t.ok} /><Text style={{ fontFamily: font.b, fontSize: 12.5, color: t.ok }}>{tr('hxConfirmed')}</Text>
        </View>
      </View>
      <LinearGradient colors={['#7d62f2', '#5f43df']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={[{ position: 'absolute', left: 150, top: 204, width: 206, borderRadius: 20, borderBottomRightRadius: 6, paddingVertical: 11, paddingHorizontal: 14, zIndex: 5 }, { boxShadow: '0 14px 26px -12px rgba(91,63,214,.8)' } as any]}>
        <Text style={{ fontFamily: font.b, fontSize: 13, lineHeight: 17, color: '#fff' }}>{tr('hxLate')}</Text>
        <Text style={{ fontFamily: font.s, fontSize: 10.5, color: 'rgba(255,255,255,.8)', textAlign: 'right', marginTop: 3 }}>{tr('hxSent')}</Text>
      </LinearGradient>
    </Stage>
  );
}

function GhostBubble({ w, right, children }: { w: number; right?: boolean; children?: React.ReactNode }) {
  const { t } = useTheme();
  return <View style={{ alignSelf: right ? 'flex-end' : 'flex-start', width: w, paddingVertical: 10, paddingHorizontal: 12, gap: 6, backgroundColor: right ? 'rgba(111,82,237,.18)' : t.fill2, borderRadius: 16, borderBottomLeftRadius: right ? 16 : 5, borderBottomRightRadius: right ? 5 : 16 }}>{children}</View>;
}
const Bar = ({ w, c }: { w: number; c?: string }) => { const { t } = useTheme(); return <View style={{ width: w, height: 11, borderRadius: 6, backgroundColor: c ?? (t.dark ? t.fill : '#e9e2f6') }} />; };

function ChatEmptyHero({ salons }: { salons: Salon[] }) {
  const { t } = useTheme(); const { t: tr } = useI18n();
  const five = [0, 1, 2, 3, 4].map((i) => salons[i] ?? null);
  return (
    <Stage h={282}>
      <Blob x={0} y={10} w={210} h={190} c={LILAC} /><Blob x={200} y={30} w={210} h={190} c={BLUSH} /><Blob x={110} y={150} w={220} h={120} c={SAND} />
      <View style={{ position: 'absolute', left: 0, right: 0, top: 14, flexDirection: 'row', justifyContent: 'center' }}>
        {five.map((s, i) => <View key={i} style={{ marginLeft: i ? -12 : 0, zIndex: 5 - i }}><Av s={s} size={60} name={['booqi', 'salon', 'look', 'hair', 'nail'][i]} /></View>)}
      </View>
      <Text style={{ position: 'absolute', left: 0, right: 0, top: 86, textAlign: 'center', fontFamily: font.x, fontSize: 11, letterSpacing: 1.1, textTransform: 'uppercase', color: t.vtext }}>{tr('hxYourSalons')}</Text>
      <View style={{ position: 'absolute', left: 40, top: 116, width: 313, height: 150, padding: 14, borderRadius: 22, borderWidth: 1.5, borderStyle: 'dashed', borderColor: 'rgba(111,82,237,.3)', backgroundColor: t.dark ? 'rgba(31,27,43,.7)' : 'rgba(255,255,255,.7)', overflow: 'hidden', gap: 9 }}>
        <View style={{ flexDirection: 'row', alignItems: 'flex-end', gap: 8 }}><Av s={five[0]} size={34} name="booqi" /><GhostBubble w={170}><Bar w={130} /><Bar w={90} /></GhostBubble></View>
        <GhostBubble w={150} right><Bar w={100} c="rgba(111,82,237,.28)" /></GhostBubble>
        <View style={{ flexDirection: 'row', alignItems: 'flex-end', gap: 8 }}><Av s={five[1]} size={34} name="salon" /><GhostBubble w={140}><Bar w={100} /></GhostBubble></View>
        <LinearGradient colors={['rgba(255,255,255,0)', t.canvas]} start={{ x: 0, y: 0.35 }} end={{ x: 0, y: 1 }} style={{ position: 'absolute', left: 0, right: 0, bottom: 0, height: 80 }} />
      </View>
    </Stage>
  );
}

export function ChatGuestBody({ salons, onIn, onUp }: { salons: Salon[]; onIn: () => void; onUp: () => void }) {
  const { t: tr } = useI18n();
  return (
    <View>
      <ChatGuestHero salons={salons} />
      <Head h={tr('hxMsgH')} p={tr('hxMsgS')} />
      <View style={{ marginTop: 8 }}>
        <Benefit icon="chat" tone="v" title={tr('hxMsgB1')} text={tr('hxMsgB1s')} />
        <Benefit icon="clock" tone="g" title={tr('hxMsgB2')} text={tr('hxMsgB2s')} />
        <Benefit icon="receipt" tone="a" title={tr('hxMsgB3')} text={tr('hxMsgB3s')} />
      </View>
      <AuthButtons onIn={onIn} onUp={onUp} />
    </View>
  );
}
export function ChatEmptyBody({ salons, onBrowse }: { salons: Salon[]; onBrowse: () => void }) {
  const { t: tr } = useI18n();
  return (
    <View>
      <ChatEmptyHero salons={salons} />
      <Head h={tr('hxMsgNone')} p={tr('hxMsgNoneS')} />
      <Button label={tr('acBrowse')} onPress={onBrowse} style={{ width: '100%', marginTop: 16 }} />
      <InfoCard tint icon="chat" title={tr('hxMsgTipT')} text={tr('hxMsgTipS')} />
    </View>
  );
}

/* ---------- Ödənişlər ---------- */
function Receipt({ x, y, rot }: { x: number; y: number; rot: string }) {
  const { t } = useTheme();
  const l = t.dark ? t.fill : '#ece6f7';
  return (
    <View style={[{ position: 'absolute', left: x, top: y, width: 196, height: 178, backgroundColor: t.surface, borderTopLeftRadius: 14, borderTopRightRadius: 14, padding: 16, transform: [{ rotate: rot }], gap: 9 }, photoShadow as any]}>
      <View style={{ width: 70, height: 10, borderRadius: 5, backgroundColor: t.dark ? t.fill2 : '#d9cdf7' }} />
      {[[90, 36], [70, 36], [100, 36]].map(([a, b], i) => <View key={i} style={{ flexDirection: 'row', justifyContent: 'space-between' }}><View style={{ width: a, height: 8, borderRadius: 4, backgroundColor: l }} /><View style={{ width: b, height: 8, borderRadius: 4, backgroundColor: l }} /></View>)}
    </View>
  );
}
function WalletHero() {
  const { t: tr } = useI18n();
  return (
    <Stage h={286}>
      <Blob x={0} y={30} w={230} h={200} c={LILAC} /><Blob x={220} y={20} w={210} h={200} c={BLUSH} /><Blob x={130} y={170} w={220} h={110} c={SAND} />
      <Receipt x={52} y={8} rot="-9deg" /><Receipt x={150} y={0} rot="7deg" />
      <View style={[{ position: 'absolute', left: 40, top: 76, width: 313, height: 180, borderRadius: 26, overflow: 'hidden', transform: [{ rotate: '-2deg' }], zIndex: 3 }, { boxShadow: '0 26px 40px -20px rgba(80,40,160,.65)' } as any]}>
        <View style={{ position: 'absolute', inset: 0, experimental_backgroundImage: 'radial-gradient(70% 80% at 100% 0%, rgba(255,194,207,.55), rgba(255,194,207,0) 60%), radial-gradient(60% 70% at 0% 100%, rgba(255,217,161,.35), rgba(255,217,161,0) 60%), linear-gradient(135deg, #6f52ed 0%, #9a4fd0 55%, #e83e63 120%)' } as any} />
        <View style={{ padding: 20, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
          <Wordmark height={22} color="#ffffff" />
          <LinearGradient colors={['#ffe3a8', '#e9b95e']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={{ width: 38, height: 28, borderRadius: 7 }} />
        </View>
        <View style={{ position: 'absolute', left: 20, right: 20, bottom: 18, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-end' }}>
          <View>
            <Text style={{ fontFamily: font.b, fontSize: 11, letterSpacing: 0.7, textTransform: 'uppercase', color: 'rgba(255,255,255,.8)' }}>{tr('hxPayLbl')}</Text>
            <Text style={{ fontFamily: font.x, fontSize: 22, letterSpacing: -0.4, color: '#fff' }}>{tr('hxAtSalon')}</Text>
          </View>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, height: 30, paddingHorizontal: 12, borderRadius: 15, backgroundColor: 'rgba(255,255,255,.2)' }}><Icon name="store" size={16} color="#fff" /><Text style={{ fontFamily: font.x, fontSize: 12, color: '#fff' }}>{tr('hxReceipt')}</Text></View>
        </View>
      </View>
    </Stage>
  );
}
export function PayGuestBody({ onIn, onUp }: { onIn: () => void; onUp: () => void }) {
  const { t: tr } = useI18n();
  return (
    <View>
      <WalletHero />
      <Head h={tr('hxPayH')} p={tr('hxPayS')} />
      <View style={{ marginTop: 8 }}>
        <Benefit icon="receipt" tone="v" title={tr('hxPayB1')} text={tr('hxPayB1s')} />
        <Benefit icon="card" tone="g" title={tr('hxPayB2')} text={tr('hxPayB2s')} />
        <Benefit icon="clock" tone="a" title={tr('hxPayB3')} text={tr('hxPayB3s')} />
      </View>
      <AuthButtons onIn={onIn} onUp={onUp} />
    </View>
  );
}
export function PayEmptyBody({ onBrowse }: { onBrowse: () => void }) {
  const { t: tr } = useI18n();
  return (
    <View>
      <WalletHero />
      <Head h={tr('hxPayNone')} p={tr('hxPayNoneS')} />
      <InfoCard icon="store" title={tr('hxPayInfoT')} text={tr('hxPayInfoS')} />
      <Button label={tr('hxDiscover')} onPress={onBrowse} style={{ width: '100%', marginTop: 16 }} />
    </View>
  );
}

/* ---------- Hədiyyə kartları ---------- */
function GiftCardTile({ x, y, rot, z, s, logo, name, amt, colors, chip }: { x: number; y: number; rot: string; z: number; s: S; logo: S; name: string; amt: string; colors: [string, string, string]; chip?: boolean }) {
  const { t } = useTheme(); const { t: tr } = useI18n();
  return (
    <View style={[{ position: 'absolute', left: x, top: y, width: 210, height: 130, borderRadius: 22, borderWidth: 3, borderColor: t.dark ? t.canvas : '#fff', overflow: 'hidden', transform: [{ rotate: rot }], zIndex: z }, photoShadow as any]}>
      <Photo uri={pic(s)} name={s?.name ?? name} w={500} style={{ position: 'absolute', inset: 0 } as any} />
      <LinearGradient colors={colors} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={{ position: 'absolute', inset: 0 } as any} />
      <View style={{ position: 'absolute', left: 12, right: 12, top: 10, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
        <Av s={logo} size={34} name={name} />
        {chip ? <View style={{ paddingHorizontal: 9, paddingVertical: 4, borderRadius: 999, backgroundColor: 'rgba(255,255,255,.92)' }}><Text style={{ fontFamily: font.x, fontSize: 10.5, letterSpacing: 0.4, textTransform: 'uppercase', color: '#1d1730' }}>{tr('hxGiftLbl')}</Text></View> : null}
      </View>
      <View style={{ position: 'absolute', left: 14, right: 14, bottom: 11, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-end' }}>
        <Text numberOfLines={1} style={{ flex: 1, fontFamily: font.b, fontSize: 11.5, color: '#fff' }}>{name}</Text>
        <Text style={{ fontFamily: font.x, fontSize: 26, letterSpacing: -0.7, color: '#fff' }}>{amt}</Text>
      </View>
    </View>
  );
}
function GiftHero({ salons }: { salons: Salon[] }) {
  const s = (i: number) => salons[i] ?? null;
  return (
    <Stage h={268}>
      <Blob x={-10} y={50} w={230} h={200} c={LILAC} /><Blob x={220} y={20} w={210} h={200} c={BLUSH} /><Blob x={120} y={170} w={220} h={100} c={SAND} />
      <GiftCardTile x={10} y={40} rot="-8deg" z={1} s={s(0)} logo={s(0)} name={s(0)?.name ?? 'booqi'} amt="₼ 50" colors={['rgba(111,82,237,.9)', 'rgba(168,120,255,.55)', 'rgba(29,23,48,.6)']} />
      <GiftCardTile x={172} y={30} rot="8deg" z={2} s={s(1)} logo={s(1)} name={s(1)?.name ?? 'salon'} amt="₼ 30" colors={['rgba(232,62,99,.88)', 'rgba(255,168,100,.55)', 'rgba(29,23,48,.55)']} />
      <GiftCardTile x={84} y={98} rot="-2deg" z={3} s={s(2)} logo={s(2)} name={s(2)?.name ?? 'look'} amt="₼ 100" chip colors={['rgba(91,63,214,.9)', 'rgba(232,62,99,.6)', 'rgba(29,23,48,.55)']} />
      <SampleTag x={312} y={2} />
    </Stage>
  );
}
function Steps() {
  const { t } = useTheme(); const { t: tr } = useI18n();
  const items: [string, string, string, string, 'v' | 'g' | 'a'][] = [['store', 'hxStep1', 'hxStep1s', '1', 'v'], ['cash', 'hxStep2', 'hxStep2s', '2', 'g'], ['send', 'hxStep3', 'hxStep3s', '3', 'a']];
  return (
    <View style={{ flexDirection: 'row', gap: 8, marginTop: 16 }}>
      {items.map(([ic, a, b, n, tone]) => {
        const bg = tone === 'v' ? t.vsoft : tone === 'g' ? t.gsoft : (t.dark ? 'rgba(255,181,71,.18)' : '#fbecd6');
        const fg = tone === 'v' ? t.vtext : tone === 'g' ? t.gink : (t.dark ? '#ffd18a' : '#8a5a00');
        return (
          <View key={n} style={[{ flex: 1, borderRadius: 20, backgroundColor: t.surface, paddingTop: 12, paddingBottom: 11, paddingHorizontal: 8, alignItems: 'center' }, cardShadow as any]}>
            <View style={{ position: 'absolute', top: 8, left: 8, width: 20, height: 20, borderRadius: 10, backgroundColor: t.ink, alignItems: 'center', justifyContent: 'center' }}><Text style={{ fontFamily: font.x, fontSize: 11, color: t.canvas }}>{n}</Text></View>
            <View style={{ width: 42, height: 42, borderRadius: 14, backgroundColor: bg, alignItems: 'center', justifyContent: 'center', marginBottom: 7 }}><Icon name={ic} size={21} color={fg} /></View>
            <Text style={{ fontFamily: font.x, fontSize: 13, color: t.ink, textAlign: 'center' }}>{tr(a)}</Text>
            <Text style={{ fontFamily: font.s, fontSize: 11, lineHeight: 14, color: t.muted, textAlign: 'center', marginTop: 2 }}>{tr(b)}</Text>
          </View>
        );
      })}
    </View>
  );
}
export function GiftGuestBody({ salons, onIn, onUp }: { salons: Salon[]; onIn: () => void; onUp: () => void }) {
  const { t: tr } = useI18n();
  return (
    <View>
      <GiftHero salons={salons} />
      <Head h={tr('hxGiftH')} p={tr('hxGiftS')} />
      <Steps />
      <AuthButtons onIn={onIn} onUp={onUp} />
    </View>
  );
}
export function GiftEmptyBody({ salons, sellers, onBuy, onAddCode, onSalon }: { salons: Salon[]; sellers: Salon[]; onBuy?: () => void; onAddCode: () => void; onSalon: (s: Salon) => void }) {
  const { t } = useTheme(); const { t: tr } = useI18n();
  return (
    <View>
      <GiftHero salons={salons} />
      <Head h={tr('acGiftEmpty')} p={tr('acGiftEmptyS')} />
      <View style={{ flexDirection: 'row', gap: 8, marginTop: 14 }}>
        {onBuy ? <Button label={tr('acGiftBuy')} onPress={onBuy} style={{ flex: 1.2, paddingHorizontal: 14 }} /> : null}
        <Button kind="outline" label={tr('hxAddCode')} onPress={onAddCode} style={{ flex: 1, paddingHorizontal: 14 }} />
      </View>
      {sellers.length > 0 ? (
        <View style={{ marginTop: 16 }}>
          <Text style={{ fontFamily: font.x, fontSize: 17, color: t.ink, marginBottom: 10 }}>{tr('hxGiftSalons')}</Text>
          <View style={{ flexDirection: 'row', gap: 10 }}>
            {sellers.slice(0, 3).map((x) => (
              <Pressable key={x.id} onPress={() => onSalon(x)} accessibilityRole="button" accessibilityLabel={`${x.name}, ${tr('hxGiftLbl')}`} style={[{ flex: 1, height: 112, borderRadius: 16, overflow: 'hidden', backgroundColor: t.fill2 }, photoShadow as any]}>
                <Photo uri={pic(x)} name={x.name} category={x.category} w={300} style={{ position: 'absolute', inset: 0 } as any} />
                <LinearGradient colors={['rgba(29,23,48,0)', 'rgba(29,23,48,.8)']} locations={[0.4, 1]} style={{ position: 'absolute', inset: 0 } as any} />
                <View style={{ position: 'absolute', left: 8, top: 8, height: 22, paddingHorizontal: 8, borderRadius: 11, backgroundColor: 'rgba(255,255,255,.94)', flexDirection: 'row', alignItems: 'center', gap: 4 }}><Icon name="gift" size={12} color="#5b3fd6" /><Text style={{ fontFamily: font.x, fontSize: 10.5, color: '#5b3fd6' }}>{tr('hxGiftLbl')}</Text></View>
                <View style={{ position: 'absolute', left: 10, right: 10, bottom: 9 }}>
                  <Text numberOfLines={1} style={{ fontFamily: font.b, fontSize: 13.5, color: '#fff' }}>{x.name}</Text>
                  <Text numberOfLines={1} style={{ fontFamily: font.s, fontSize: 11.5, color: '#fff' }}>{x.city ?? ''}</Text>
                </View>
              </Pressable>
            ))}
          </View>
        </View>
      ) : null}
      <InfoCard tint icon="shield" title={tr('hxGiftNoteT')} text={tr('hxGiftNoteS')} />
    </View>
  );
}

/* ---------- Bildirişlər ---------- */
function Ghost({ icon, tone, title, text }: { icon: string; tone: 'v' | 'g' | 'a'; title: string; text: string }) {
  const { t } = useTheme();
  const bg = tone === 'v' ? t.vsoft : tone === 'g' ? t.gsoft : (t.dark ? 'rgba(255,181,71,.18)' : '#fbecd6');
  const fg = tone === 'v' ? t.vtext : tone === 'g' ? t.gink : (t.dark ? '#ffd18a' : '#8a5a00');
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 11, paddingVertical: 10, paddingHorizontal: 12, borderRadius: 18, backgroundColor: t.surface, borderWidth: 1, borderColor: t.line, marginBottom: 8 }}>
      <View style={{ width: 36, height: 36, borderRadius: 12, backgroundColor: bg, alignItems: 'center', justifyContent: 'center' }}><Icon name={icon} size={18} color={fg} /></View>
      <View style={{ flex: 1 }}>
        <Text numberOfLines={1} style={{ fontFamily: font.x, fontSize: 13, color: t.ink }}>{title}</Text>
        <Text numberOfLines={1} style={{ fontFamily: font.s, fontSize: 12, color: t.muted }}>{text}</Text>
      </View>
    </View>
  );
}
export function BellEmptyBody({ salons, onSettings }: { salons: Salon[]; onSettings: () => void }) {
  const { t } = useTheme(); const { t: tr } = useI18n();
  const n = (i: number) => salons[i]?.name ?? ['Lale Nail Bar', 'Mirvari', 'Barber 28'][i];
  return (
    <View>
      <Stage h={216}>
        <Blob x={0} y={10} w={230} h={200} c={LILAC} /><Blob x={200} y={20} w={220} h={200} c={BLUSH} /><Blob x={110} y={120} w={200} h={100} c={SAND} />
        <View style={{ position: 'absolute', left: 98, top: 10, width: 196, height: 196, borderRadius: 98, borderWidth: 1.5, borderColor: 'rgba(111,82,237,.14)', backgroundColor: t.dark ? 'rgba(255,255,255,.04)' : 'rgba(255,255,255,.3)' }} />
        <View style={{ position: 'absolute', left: 132, top: 44, width: 128, height: 128, borderRadius: 64, borderWidth: 1.5, borderColor: 'rgba(111,82,237,.22)', backgroundColor: t.dark ? 'rgba(255,255,255,.06)' : 'rgba(255,255,255,.55)' }} />
        <View style={[{ position: 'absolute', left: 156, top: 68, width: 80, height: 80, borderRadius: 40, backgroundColor: t.surface, alignItems: 'center', justifyContent: 'center' }, { boxShadow: '0 18px 30px -14px rgba(80,40,160,.55)' } as any]}><Icon name="bell" size={34} color={t.vtext} /></View>
      </Stage>
      <Head h={tr('acNotifEmpty')} p={tr('hxNotifS')} />
      <View accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={{ marginTop: 10, opacity: 0.6 }}>
        <Ghost icon="cal" tone="v" title={tr('hxNfBook')} text={`${tr('hxNfBookS')} · ${n(0)}`} />
        <Ghost icon="chat" tone="g" title={tr('hxNfReply')} text={`${n(1)} · ${tr('hxNfReplyS')}`} />
        <View style={{ opacity: 0.5 }}><Ghost icon="spark" tone="a" title={tr('hxNfLook')} text={`${n(2)} · ${tr('hxNfLookS')}`} /></View>
      </View>
      <View style={{ alignItems: 'center', marginTop: 6 }}>
        <Pressable onPress={onSettings} accessibilityRole="link" style={{ minHeight: 44, paddingHorizontal: 18, borderRadius: 22, backgroundColor: t.vsoft, alignItems: 'center', justifyContent: 'center' }}>
          <Text style={{ fontFamily: font.b, fontSize: 15, color: t.vtext }}>{tr('acNotifSettings')}</Text>
        </Pressable>
      </View>
    </View>
  );
}
