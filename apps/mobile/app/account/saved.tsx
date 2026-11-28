import React, { useCallback, useRef, useState } from 'react';
import { View } from 'react-native';
import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { LinearGradient } from 'expo-linear-gradient';
import { Pressable } from '@/components/Pressable';
import { Text } from '@/components/Text';
import { Icon } from '@/components/Icon';
import { Photo, Skeleton } from '@/components/ui';
import { Empty, Page, Seg, SignedOut, Tag, useLoad, useSession } from '@/components/acct';
import { useTheme } from '@/theme/ThemeContext';
import { useI18n } from '@/i18n';
import { cardShadow, font, photoShadow } from '@/theme/tokens';
import * as A from '@/lib/api-account';
import { money } from '@/lib/format';

const Heart = ({ onPress, label }: { onPress: () => void; label: string }) => (
  <Pressable onPress={onPress} accessibilityRole="button" accessibilityLabel={label} style={{ position: 'absolute', top: 10, right: 10, width: 34, height: 34, borderRadius: 17, backgroundColor: 'rgba(255,255,255,.92)', alignItems: 'center', justifyContent: 'center' }}>
    <Icon name="heart" size={18} color="#e83e63" filled />
  </Pressable>
);

/** F32 Saxlanılanlar: salons (search-card language) and F33 looks (two-column photo wall). */
export default function Saved() {
  const { t } = useTheme(); const { t: tr } = useI18n(); const s = useSession(); const q = useLocalSearchParams<{ tab?: string }>();
  const [tab, setTab] = useState<'salons' | 'looks'>(q.tab === 'looks' ? 'looks' : 'salons');
  const salons = useLoad(A.favorites); const looks = useLoad(A.savedLooks);
  const first = useRef(true); const { reload: rs } = salons; const { reload: rl } = looks;
  useFocusEffect(useCallback(() => { if (first.current) { first.current = false; return; } rs(); rl(); }, [])); // eslint-disable-line react-hooks/exhaustive-deps
  if (!s) return <SignedOut title={tr('acSaved')} icon="heart" h={tr('acSoSavedH')} p={tr('acSoSavedS')} />;
  const sl = salons.d ?? []; const lk = looks.d ?? [];
  const open = (id: string) => router.push(`/salon/${id}` as any);
  return (
    <Page title={tr('acSaved')}>
      <View style={{ marginTop: 6 }}><Seg value={tab} onChange={setTab} items={[{ k: 'salons', label: `${tr('acSalons')}${salons.d ? ` · ${sl.length}` : ''}` }, { k: 'looks', label: `${tr('acLooks')}${looks.d ? ` · ${lk.length}` : ''}` }]} /></View>
      {tab === 'salons' ? (
        salons.loading ? <Skeleton w="100%" h={220} r={20} style={{ marginTop: 12 }} /> : salons.err ? <Empty icon="heart" title={tr('acLoadFail')} cta={tr('acRetry')} onCta={salons.reload} />
        : sl.length === 0 ? <Empty icon="heart" title={tr('acNoSavedSalons')} text={tr('acNoSavedSalonsS')} cta={tr('acBrowse')} onCta={() => router.push('/(tabs)/search' as any)} />
        : sl.map((x) => (
          <Pressable key={x.id} onPress={() => open(x.id)} accessibilityRole="button" accessibilityLabel={x.name} noScale style={[{ borderRadius: 20, overflow: 'hidden', backgroundColor: t.surface, marginTop: 12 }, cardShadow as any]}>
            <View style={{ height: 150 }}><Photo uri={x.coverUrl} name={x.name} category={x.category} w={640} style={{ flex: 1 }} /><Heart label={tr('saveLbl')} onPress={async () => { await A.unfavorite(s.token, x.id).catch(() => {}); salons.reload(); }} /></View>
            <View style={{ padding: 12, paddingTop: 10 }}>
              <View style={{ flexDirection: 'row', justifyContent: 'space-between', gap: 8 }}>
                <Text style={{ flex: 1, fontFamily: font.x, fontSize: 17, color: t.ink }} numberOfLines={1}>{x.name}</Text>
                {x.rating != null ? <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}><Icon name="star" size={14} color="#ffb547" filled /><Text style={{ fontFamily: font.b, fontSize: 14, color: t.ink }}>{x.rating.toFixed(1).replace('.', ',')}{x.reviews ? <Text style={{ fontFamily: font.s, fontSize: 12, color: t.muted }}> ({x.reviews})</Text> : null}</Text></View> : null}
              </View>
              {x.address ? <Text style={{ fontFamily: font.s, fontSize: 13, color: t.muted, marginTop: 2 }} numberOfLines={1}>{x.address}</Text> : null}
            </View>
          </Pressable>))
      ) : (
        looks.loading ? <Skeleton w="100%" h={236} r={18} style={{ marginTop: 12 }} /> : looks.err ? <Empty icon="spark" title={tr('acLoadFail')} cta={tr('acRetry')} onCta={looks.reload} />
        : lk.length === 0 ? <Empty icon="spark" title={tr('acNoSavedLooks')} text={tr('acNoSavedLooksS')} cta={tr('tabLooks')} onCta={() => router.push('/(tabs)/looks' as any)} />
        : <View style={{ flexDirection: 'row', gap: 10, marginTop: 12 }}>
            {[0, 1].map((col) => (
              <View key={col} style={{ flex: 1, gap: 10 }}>
                {lk.filter((_, i) => i % 2 === col).map((l, i) => (
                  <Pressable key={l.id} onPress={() => open(l.salonId)} accessibilityRole="button" accessibilityLabel={l.title ?? l.salonName} noScale style={[{ height: (i + col) % 2 === 0 ? 236 : 150, borderRadius: 18, overflow: 'hidden' }, photoShadow as any]}>
                    <Photo uri={l.photoUrl} name={l.title ?? l.salonName} w={420} style={{ position: 'absolute', inset: 0 }} />
                    <LinearGradient colors={['rgba(29,23,48,0)', 'rgba(29,23,48,.75)']} locations={[0.55, 1]} style={{ position: 'absolute', inset: 0 }} />
                    <Heart label={tr('saveLbl')} onPress={async () => { await A.unsaveLook(s.token, l.id).catch(() => {}); looks.reload(); }} />
                    <View style={{ position: 'absolute', left: 10, right: 10, bottom: 10 }}>
                      <Text style={{ fontFamily: font.b, fontSize: 13.5, color: '#fff' }} numberOfLines={1}>{l.title ?? l.salonName}</Text>
                      <Text style={{ fontFamily: font.s, fontSize: 11.5, color: '#fff' }} numberOfLines={1}>{[l.salonName, l.priceFrom != null ? money(l.priceFrom, l.currency) : null].filter(Boolean).join(' · ')}</Text>
                    </View>
                  </Pressable>))}
              </View>))}
          </View>
      )}
    </Page>
  );
}
