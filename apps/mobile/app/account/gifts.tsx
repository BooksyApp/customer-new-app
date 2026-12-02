import React, { useState } from 'react';
import { View } from 'react-native';
import { router } from 'expo-router';
import { LinearGradient } from 'expo-linear-gradient';
import { Text } from '@/components/Text';
import { Button, Photo, Skeleton } from '@/components/ui';
import { Wordmark } from '@/components/Wordmark';
import { BottomSheet } from '@/components/BottomSheet';
import { GiftEmptyBody, useGiftSalons, useShowcase } from '@/components/acct-hero';
import { Empty, Field, HSec, Page, SignedOut, Tag, Title, useLoad, useSession } from '@/components/acct';
import { useTheme } from '@/theme/ThemeContext';
import { useI18n } from '@/i18n';
import { font, photoShadow } from '@/theme/tokens';
import { FlagGate } from '@/components/Soon';
import * as A from '@/lib/api-account';
import { money } from '@/lib/format';
import { fill } from '@/components/booking-ui';

/** F41 Hədiyyə kartlarım: each card a photo tile with the salon's name, balance, expiry. */
function GiftsScreen() {
  const { t } = useTheme(); const { t: tr } = useI18n(); const s = useSession();
  const w = useLoad(A.wallet); const feat = A.useFeatures(); const canBuy = !!feat?.onlinePayments;
  const [code, setCode] = useState(''); const [m, setM] = useState<{ ok: boolean; t: string } | null>(null);
  const none = !!w.d && (w.d.giftCards ?? []).length === 0;
  const salons = useShowcase(8, none);
  const sellers = useGiftSalons(salons);
  const [sheet, setSheet] = useState(false);
  if (!s) return <SignedOut kind="gift" title={tr('acGiftTitle')} icon="gift" h={tr('acSoGiftH')} p={tr('acSoGiftS')} />;
  const claim = async () => { try { await A.claimGift(s.token, code.trim()); setCode(''); setM({ ok: true, t: tr('acGiftAdded') }); w.reload(); } catch { setM({ ok: false, t: tr('error') }); } };
  const cards = w.d?.giftCards ?? [];
  const codeField = (<>
      <Field label={tr('acGiftCodePh')} value={code} onChangeText={setCode} autoCapitalize="characters" autoCorrect={false}
        trailing={<Button label={tr('saveLbl')} size="sm" kind="soft" disabled={code.trim().length < 4} onPress={async () => { await claim(); setSheet(false); }} />} />
      {m ? <Text style={{ fontFamily: font.s, fontSize: 12, color: m.ok ? t.ok : '#b42318', marginTop: 6, marginHorizontal: 4 }}>{m.t}</Text> : null}
  </>);
  if (none) return (
    <Page title={tr('acGiftTitle')} mesh>
      <GiftEmptyBody salons={salons} sellers={canBuy ? sellers : []} onBuy={canBuy ? () => router.push('/account/gift-buy' as any) : undefined} onAddCode={() => setSheet(true)} onSalon={() => { if (canBuy) router.push('/account/gift-buy' as any); }} />
      <BottomSheet open={sheet} onClose={() => setSheet(false)} contentStyle={{ paddingHorizontal: 18, paddingBottom: 28, gap: 8 }}>
        <Text style={{ fontFamily: font.x, fontSize: 18, color: t.ink }}>{tr('acGiftCode')}</Text>
        {codeField}
      </BottomSheet>
    </Page>
  );
  return (
    <Page title={tr('acGiftTitle')} sub={tr('acGiftSub')}>
      {w.loading ? <Skeleton w="100%" h={216} r={20} /> : w.err ? <Empty icon="gift" title={tr('acLoadFail')} cta={tr('acRetry')} onCta={w.reload} />
        : cards.length === 0 ? <Empty icon="gift" title={tr('acGiftEmpty')} text={tr('acGiftEmptyS')} cta={canBuy ? tr('acGiftBuy') : undefined} onCta={() => router.push('/account/gift-buy' as any)} />
        : cards.map((g, i) => (
          <View key={g.code} style={[{ height: i === 0 ? 216 : 150, borderRadius: 20, overflow: 'hidden', marginTop: i ? 12 : 4 }, photoShadow as any]}>
            <Photo uri={null} name={g.businessName ?? 'booqi'} style={{ position: 'absolute', inset: 0 }} />
            <LinearGradient colors={['rgba(29,23,48,.25)', 'rgba(29,23,48,.78)']} style={{ position: 'absolute', inset: 0 }} />
            <View style={{ position: 'absolute', top: 18, left: 18 }}><Wordmark height={26} color="#ffffff" /></View>
            <View style={{ position: 'absolute', top: 16, right: 16 }}><Tag kind="w" icon="store" label={g.businessName ?? 'booqi'} /></View>
            <View style={{ position: 'absolute', left: 18, right: 18, bottom: 16, flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'space-between' }}>
              <Text style={{ fontFamily: font.x, fontSize: 36, letterSpacing: -1, color: '#fff' }}>{money(g.balance, g.currency)}</Text>
              <View><Text style={{ fontFamily: font.b, fontSize: 15, color: '#fff', textAlign: 'right' }}>{fill(tr('acGiftLeft'), { a: money(g.initialAmount, g.currency) })}</Text>
                {g.expiresAt ? <Text style={{ fontFamily: font.s, fontSize: 12.5, color: '#fff', textAlign: 'right' }}>{fill(tr('acGiftUntil'), { d: g.expiresAt.slice(0, 10) })}</Text> : null}</View>
            </View>
          </View>))}
      <HSec title={tr('acGiftCode')} style={{ marginTop: 20, marginBottom: 0 }} />
      <Field label={tr('acGiftCodePh')} value={code} onChangeText={setCode} autoCapitalize="characters" autoCorrect={false}
        trailing={<Button label={tr('saveLbl')} size="sm" kind="soft" disabled={code.trim().length < 4} onPress={claim} />} />
      {m ? <Text style={{ fontFamily: font.s, fontSize: 12, color: m.ok ? t.ok : '#b42318', marginTop: 6, marginHorizontal: 4 }}>{m.t}</Text> : null}
      {canBuy ? <Button label={tr('acGiftBuy')} onPress={() => router.push('/account/gift-buy' as any)} style={{ marginTop: 14, width: '100%' }} /> : null}
    </Page>
  );
}

export default function Gifts() { return <FlagGate flag="gift_cards"><GiftsScreen /></FlagGate>; }
