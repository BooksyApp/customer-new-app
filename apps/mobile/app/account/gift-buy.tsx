import React, { useEffect, useState } from 'react';
import { Linking, View } from 'react-native';
import { Redirect, router } from 'expo-router';
import { Text } from '@/components/Text';
import { Button } from '@/components/ui';
import { Chip, Empty, Field, GLbl, Page, SignedOut, Tag, useLoad, useSession } from '@/components/acct';
import { useTheme } from '@/theme/ThemeContext';
import { useI18n } from '@/i18n';
import { font } from '@/theme/tokens';
import { FlagGate } from '@/components/Soon';
import * as A from '@/lib/api-account';
import { isComingSoon } from '@/lib/api';
import { fill } from '@/components/booking-ui';

const BACK = 'https://getbooqi.tech/me/gift-cards';
/** F42 Hədiyyə kartı al: pick a saved salon, amount, recipient; ends at the checkout call. Unavailable state when the salon or platform has online sales off. */
function GiftBuyScreen() {
  const { t } = useTheme(); const { t: tr, lang } = useI18n(); const s = useSession();
  const fav = useLoad(A.favorites);
  const [salon, setSalon] = useState<A.SavedSalon | null>(null);
  const [sales, setSales] = useState<A.OnlineSales | null | 'off'>(null);
  const [amount, setAmount] = useState<number | null>(null); const [custom, setCustom] = useState('');
  const [to, setTo] = useState(''); const [mail, setMail] = useState(''); const [note, setNote] = useState(''); const [err, setErr] = useState(false); const [soonMsg, setSoonMsg] = useState(''); const [busy, setBusy] = useState(false);
  const feat = A.useFeatures(); const pay: boolean | null = feat ? feat.onlinePayments : null;
  useEffect(() => { if (!salon) return; setSales(null); setAmount(null); A.onlineSales(salon.id).then(setSales).catch(() => setSales('off')); }, [salon]);
  if (!s) return <SignedOut title={tr('acGiftBuy')} />;
  if (pay === null) return <Page title={tr('acGiftBuy')}><View /></Page>;
  if (!pay) return <Redirect href={'/account/gifts' as any} />;
  const on = sales && sales !== 'off' && sales.enabled && sales.giftCards.enabled ? sales : null;
  const presets = on?.giftCards.presets?.length ? on.giftCards.presets : [30, 50, 100];
  const value = amount ?? (Number(custom) || 0);
  const ok = !!on && value >= (on.giftCards.min ?? 1) && value <= (on.giftCards.max ?? 1e6) && to.trim() && /\S+@\S+\.\S+/.test(mail);
  const go = async () => {
    if (!salon || !ok) return; setBusy(true); setErr(false);
    try { const r = await A.giftCheckout(s.token, salon.id, { amount: value, recipientName: to.trim(), recipientEmail: mail.trim(), message: note.trim() || undefined, locale: lang, successUrl: `${BACK}?paid=1`, cancelUrl: BACK }); await Linking.openURL(r.checkoutUrl); router.back(); } catch (e) { setSoonMsg(isComingSoon(e) ? (e as Error).message : ''); setErr(true); }
    setBusy(false);
  };
  return (
    <Page title={tr('acGiftBuy')} sub={salon?.name}>
      <GLbl>{tr('acGiftPick')}</GLbl>
      {fav.loading ? null : (fav.d ?? []).length === 0 ? <Empty icon="heart" title={tr('acGiftNoSaved')} text={tr('acGiftPickS')} cta={tr('acBrowse')} onCta={() => router.push('/(tabs)/search' as any)} />
        : <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 8 }}>{(fav.d ?? []).map((f) => <Chip key={f.id} label={f.name} on={salon?.id === f.id} onPress={() => setSalon(f)} />)}</View>}
      {salon && sales === 'off' || (sales && sales !== 'off' && !on) ? <Empty icon="gift" title={tr('acGiftOff')} text={tr('acOnlineOff')} /> : null}
      {on && salon ? (
        <>
          <View style={{ marginTop: 10 }}><Tag kind="v" icon="store" label={fill(tr('acGiftOnly'), { s: salon.name })} /></View>
          <GLbl>{tr('acGiftAmount')}</GLbl>
          <View style={{ flexDirection: 'row', gap: 8, marginTop: 8 }}>
            {presets.slice(0, 3).map((p) => <View key={p} style={{ flex: 1 }}><Chip label={`${p} ₼`} on={amount === p} onPress={() => { setAmount(p); setCustom(''); }} /></View>)}
          </View>
          <Field label={`${tr('acGiftAmount')} (${on.giftCards.min ?? 1}–${on.giftCards.max ?? ''})`} value={custom} onChangeText={(v) => { setCustom(v.replace(/[^0-9]/g, '')); setAmount(null); }} keyboardType="number-pad" />
          <Field label={tr('acGiftTo')} value={to} onChangeText={setTo} />
          <Field label={tr('acGiftEmail')} value={mail} onChangeText={setMail} keyboardType="email-address" autoCapitalize="none" />
          <Field label={tr('acGiftMsg')} value={note} onChangeText={setNote} multiline maxLength={200} />
          {err ? <Text style={{ fontFamily: font.s, fontSize: 12, color: '#b42318', marginTop: 8 }}>{soonMsg || tr('error')}</Text> : null}
          <Button label={tr('acGiftOrder')} onPress={go} disabled={!ok || busy} style={{ marginTop: 14, width: '100%' }} />
        </>
      ) : null}
    </Page>
  );
}

export default function GiftBuy() { return <FlagGate flag="gift_cards"><GiftBuyScreen /></FlagGate>; }
