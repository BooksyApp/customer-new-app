import React, { useEffect, useState } from 'react';
import { View } from 'react-native';
import { Pressable } from '@/components/Pressable';
import { Text } from '@/components/Text';
import { Icon } from '@/components/Icon';
import { Photo, Skeleton } from '@/components/ui';
import { PayEmptyBody } from '@/components/acct-hero';
import { router } from 'expo-router';
import { Card, Empty, Group, HSec, Page, Row, SignedOut, Tag, useLoad, useSession } from '@/components/acct';
import { useTheme } from '@/theme/ThemeContext';
import { useI18n } from '@/i18n';
import { font, photoShadow } from '@/theme/tokens';
import * as A from '@/lib/api-account';
import { money } from '@/lib/format';
import { openReceipt } from '@/lib/share';

/** F36 Ödəniş. Online payments may be off (staging): saved cards route is then empty or 404, and the honest pay-at-salon state shows. */
export default function Payments() {
  const { t } = useTheme(); const { t: tr } = useI18n(); const s = useSession(); const feat = A.useFeatures();
  const pay = useLoad((tk) => A.payments(tk, 0));
  const cards = useLoad((tk) => A.cards(tk).catch(() => [] as A.SavedCard[]));
  const [more, setMore] = useState<A.Payment[]>([]); const [page, setPage] = useState(0); const [hasMore, setHasMore] = useState(false);
  useEffect(() => { if (pay.d) setHasMore(pay.d.hasMore); }, [pay.d]);
  if (!s) return <SignedOut kind="pay" title={tr('acPayments')} icon="receipt" h={tr('acSoPayH')} p={tr('acSoPayS')} />;
  const rows = [...(pay.d?.items ?? []), ...more];
  const loadMore = async () => { const p = page + 1; const r = await A.payments(s.token, p).catch(() => null); if (r) { setMore((m) => [...m, ...r.items]); setPage(p); setHasMore(r.hasMore); } };
  const receipt = async (p: A.Payment) => { try { openReceipt(await A.receiptHtml(s.token, p.receiptUrl), `${tr('acReceipt')} · ${p.salonName}`); } catch {} };
  if (!pay.loading && !pay.err && rows.length === 0 && (!feat?.onlinePayments || (!cards.loading && (cards.d?.length ?? 0) === 0))) return <Page title={tr('acPayments')} mesh><PayEmptyBody onBrowse={() => router.push('/(tabs)/search' as any)} /></Page>;
  return (
    <Page title={tr('acPayments')}>
      <View style={[{ borderRadius: 24, overflow: 'hidden', height: 210, marginTop: 6, backgroundColor: '#1d1730', justifyContent: 'flex-end' }, photoShadow as any]}>
        <View pointerEvents="none" style={{ position: 'absolute', inset: 0, experimental_backgroundImage: 'radial-gradient(70% 90% at 100% 0%, rgba(111,82,237,.7), rgba(111,82,237,0) 60%), radial-gradient(60% 70% at 0% 100%, rgba(255,168,187,.35), rgba(255,168,187,0) 60%)' } as any} />
        <View style={{ padding: 16, gap: 4 }}>
          <Tag kind="w" icon="store" label={tr('acPayAtSalon')} />
          <Text style={{ fontFamily: font.x, fontSize: 24, letterSpacing: -0.5, lineHeight: 26, color: '#fff', marginTop: 8 }}>{tr('acPayHero')}</Text>
          <Text style={{ fontFamily: font.s, fontSize: 13, color: 'rgba(255,255,255,.92)' }}>{tr('acPayHeroS')}</Text>
        </View>
      </View>
      <View style={[{ marginTop: 14, backgroundColor: t.surface, borderRadius: 20, paddingHorizontal: 14, paddingVertical: 6 }]}>
        {[['acPay1', 'acPay1s'], ['acPay2', 'acPay2s'], ['acPay3', 'acPay3s']].map(([a, b], i) => (
          <View key={a} style={{ flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 10, borderBottomWidth: i === 2 ? 0 : 1, borderBottomColor: t.line }}>
            <View style={{ width: 30, height: 30, borderRadius: 15, backgroundColor: t.vsoft, alignItems: 'center', justifyContent: 'center' }}><Text style={{ fontFamily: font.x, fontSize: 13, color: t.vtext }}>{i + 1}</Text></View>
            <View style={{ flex: 1 }}><Text style={{ fontFamily: font.b, fontSize: 14.5, color: t.ink }}>{tr(a)}</Text><Text style={{ fontFamily: font.s, fontSize: 12.5, lineHeight: 17, color: t.muted }}>{tr(b)}</Text></View>
          </View>
        ))}
      </View>

      {feat?.onlinePayments ? <>
      <HSec title={tr('acCardsTitle')} style={{ marginTop: 22 }} />
      {cards.d && cards.d.length > 0 ? (
        <Group style={{ marginTop: 0 }}>{cards.d.map((c) => (
          <Row key={c.id} icon="cash" label={`${(c.brand ?? 'Card').toUpperCase()} ····${c.last4 ?? ''}`} sub={c.exp_month && c.exp_year ? `${String(c.exp_month).padStart(2, '0')}/${String(c.exp_year).slice(-2)}` : undefined}
            right={c.is_default ? <Tag kind="v" label={tr('acDefault')} /> : <Pressable onPress={async () => { await A.removeCard(s.token, c.id).catch(() => {}); cards.reload(); }}><Text style={{ fontFamily: font.s, fontSize: 13, color: '#b42318' }}>{tr('acRemove')}</Text></Pressable>} />
        ))}</Group>
      ) : <Card><Text style={{ fontFamily: font.s, fontSize: 13.5, lineHeight: 19, color: t.muted }}>{cards.loading ? '…' : `${tr('acNoCards')}. ${tr('acOnlineOff')}.`}</Text></Card>}
      </> : null}

      <HSec title={tr('acHistory')} style={{ marginTop: 22 }} />
      {pay.loading ? <Skeleton w="100%" h={64} r={16} /> : pay.err ? <Empty icon="cash" title={tr('acLoadFail')} cta={tr('acRetry')} onCta={pay.reload} />
        : rows.length === 0 ? <Card><Text style={{ fontFamily: font.s, fontSize: 13.5, lineHeight: 19, color: t.muted }}>{tr('acNoPayments')}</Text></Card>
        : <View style={{ gap: 8 }}>{rows.map((p) => (
          <Pressable key={p.id} onPress={() => receipt(p)} accessibilityRole="button" accessibilityLabel={`${tr('acReceipt')} ${p.salonName}`} noScale>
            <Card style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
              <View style={{ width: 42, height: 42, borderRadius: 14, backgroundColor: t.oksoft, alignItems: 'center', justifyContent: 'center' }}><Icon name="check" size={18} color={t.ok} /></View>
              <View style={{ flex: 1 }}><Text style={{ fontFamily: font.b, fontSize: 14, color: t.ink }} numberOfLines={1}>{p.salonName}</Text><Text style={{ fontFamily: font.s, fontSize: 12.5, color: t.muted }} numberOfLines={1}>{[p.serviceName, p.paidAt.slice(0, 10)].filter(Boolean).join(' · ')}</Text></View>
              <View style={{ alignItems: 'flex-end', gap: 4 }}><Text style={{ fontFamily: font.x, fontSize: 15, color: t.ink }}>{money(p.amount, p.currency)}</Text><Text style={{ fontFamily: font.s, fontSize: 12, color: t.vtext }}>{tr('acReceipt')}</Text></View>
            </Card>
          </Pressable>))}
          {hasMore ? <Pressable onPress={loadMore}><Text style={{ textAlign: 'center', fontFamily: font.b, fontSize: 14, color: t.vtext, padding: 10 }}>{tr('acLoadMore')}</Text></Pressable> : null}
        </View>}
    </Page>
  );
}
