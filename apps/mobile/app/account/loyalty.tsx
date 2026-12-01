import React from 'react';
import { View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { Text } from '@/components/Text';
import { Icon } from '@/components/Icon';
import { Skeleton } from '@/components/ui';
import { Empty, HSec, Page, SignedOut, Title, useLoad, useSession } from '@/components/acct';
import { useTheme } from '@/theme/ThemeContext';
import { useI18n } from '@/i18n';
import { cardShadow, font, ringColors } from '@/theme/tokens';
import * as A from '@/lib/api-account';
import { fill } from '@/components/booking-ui';
import { money } from '@/lib/format';

/** F43 Sadiqlik: a stamp pass per salon card (real visits), then points per salon. */
export default function Loyalty() {
  const { t } = useTheme(); const { t: tr } = useI18n(); const s = useSession();
  const cards = useLoad(A.loyaltyCards); const w = useLoad(A.wallet); const feat = A.useFeatures();
  if (!s) return <SignedOut title={tr('acLoyTitle')} />;
  if (feat?.flag('loyalty_cards') === false) return <Page title={tr('acLoyTitle')}><Empty icon="crown" title={tr('acSoonBadge')} text={tr('acSoonFeat')} /></Page>;
  const pts = (w.d?.points ?? []).filter((p) => p.points > 0);
  const list = cards.d ?? [];
  const empty = !cards.loading && !w.loading && list.length === 0 && pts.length === 0;
  return (
    <Page title={tr('acLoyTitle')} sub={tr('acLoySub')}>
      {cards.loading ? <Skeleton w="100%" h={260} r={24} /> : null}
      {empty ? <Empty icon="crown" title={tr('acLoyEmpty')} text={tr('acLoyEmptyS')} /> : null}
      {list.map((c, i) => {
        const n = Math.max(c.visitsRequired, 1);
        const left = Math.max(0, n - c.stamps);
        return (
          <View key={c.id} style={{ borderRadius: 24, overflow: 'hidden', padding: 16, backgroundColor: '#1d1730', marginTop: i ? 12 : 4 }}>
            <View pointerEvents="none" style={{ position: 'absolute', inset: 0, experimental_backgroundImage: 'radial-gradient(70% 90% at 100% 0%, rgba(111,82,237,.6), rgba(111,82,237,0) 60%), radial-gradient(60% 70% at 0% 100%, rgba(255,168,187,.3), rgba(255,168,187,0) 60%)' } as any} />
            <Text style={{ fontFamily: font.x, fontSize: 16, color: '#fff' }} numberOfLines={1}>{c.salon ?? c.name}</Text>
            <Text style={{ fontFamily: font.s, fontSize: 12, color: '#d9d2ea' }} numberOfLines={1}>{c.name}</Text>
            <Text style={{ fontFamily: font.x, fontSize: 40, letterSpacing: -1.6, color: '#fff', marginTop: 12 }}>{c.stamps} <Text style={{ fontFamily: font.s, fontSize: 14, letterSpacing: 0, color: '#d9d2ea' }}>{fill(tr('acVisits'), { a: String(c.stamps), b: String(n) }).replace(`${c.stamps} `, '')}</Text></Text>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 14 }}>
              {Array.from({ length: Math.min(n, 10) }).map((_, k) => {
                const done = k < c.stamps; const last = k === Math.min(n, 10) - 1;
                return (
                  <View key={k} style={{ width: '17.6%', aspectRatio: 1, borderRadius: 999, alignItems: 'center', justifyContent: 'center', overflow: 'hidden', borderWidth: last && !done ? 0 : 2, borderStyle: done ? 'solid' : 'dashed', borderColor: done ? '#fff' : 'rgba(255,255,255,.3)', backgroundColor: done ? 'rgba(255,255,255,.18)' : 'transparent' }}>
                    {last && !done ? <LinearGradient colors={[...ringColors]} style={{ position: 'absolute', inset: 0 }} /> : null}
                    {done ? <Icon name="check" size={18} color="#fff" /> : last ? <Icon name="gift" size={20} color="#fff" /> : null}
                  </View>);
              })}
            </View>
            <View style={{ marginTop: 14, padding: 12, borderRadius: 14, backgroundColor: 'rgba(255,255,255,.1)', flexDirection: 'row', gap: 10, alignItems: 'center' }}>
              <Icon name="gift" size={20} color="#ffc2cf" />
              <Text style={{ flex: 1, fontFamily: font.s, fontSize: 12.5, color: '#e7e1f5' }}>{c.rewards > 0 ? fill(tr('acRewardsReady'), { n: String(c.rewards) }) : c.reward ? `${left} · ${c.reward}` : String(left)}</Text>
            </View>
          </View>);
      })}
      {pts.length > 0 ? (
        <>
          <HSec title={tr('acPoints')} style={{ marginTop: 18 }} />
          {pts.map((p) => (
            <View key={p.businessId ?? p.businessName} style={[{ flexDirection: 'row', alignItems: 'center', gap: 12, padding: 12, borderRadius: 18, backgroundColor: t.surface, marginTop: 8 }, cardShadow as any]}>
              <View style={{ width: 44, height: 44, borderRadius: 14, backgroundColor: t.vsoft, alignItems: 'center', justifyContent: 'center' }}><Icon name="crown" size={20} color={t.vtext} /></View>
              <View style={{ flex: 1 }}><Text style={{ fontFamily: font.b, fontSize: 14.5, color: t.ink }} numberOfLines={1}>{p.businessName}</Text>
                <Text style={{ fontFamily: font.s, fontSize: 12, color: t.muted }}>{[p.tier?.name, p.worth != null ? money(p.worth) : null].filter(Boolean).join(' · ')}</Text></View>
              <Text style={{ fontFamily: font.x, fontSize: 18, color: t.ink }}>{p.points} <Text style={{ fontFamily: font.s, fontSize: 12, color: t.muted }}>{tr('acPointsAt')}</Text></Text>
            </View>))}
        </>
      ) : null}
    </Page>
  );
}
