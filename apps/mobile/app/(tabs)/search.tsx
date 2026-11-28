import { useDockInset } from '@/lib/dock';
import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { ScrollView, Switch, TextInput, View } from 'react-native';
import { Pressable } from '@/components/Pressable';
import { Text } from '@/components/Text';
import { router, useLocalSearchParams } from 'expo-router';
import * as Location from 'expo-location';
import { askWithIntro } from '@/components/PermissionIntro';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTheme } from '@/theme/ThemeContext';
import { useI18n } from '@/i18n';
import { font } from '@/theme/tokens';
import { FlashList } from '@shopify/flash-list';
import { Icon } from '@/components/Icon';
import { BottomSheet } from '@/components/BottomSheet';
import { Button, Skeleton } from '@/components/ui';
import { MapPanel } from '@/components/Map';
import { SearchResultCard } from '@/components/search/SearchResultCard';
import { searchSalons, nextFreeSlots, type SearchSalon } from '@/lib/api-search';
import { bakuToday } from '@/lib/format';
import { distanceKm } from '@/lib/geo';
import { favoriteIds, setFavorite } from '@/lib/api-account';
import { getSession, onSession } from '@/lib/session';

type Pos = { latitude: number; longitude: number };

/** Artifact F04 filter chip: 38 high, radius 999, `on` = ink fill. */
function Chip({ label, on, onPress, icon, filled }: { label: string; on: boolean; onPress: () => void; icon?: string; filled?: boolean }) {
  const { t } = useTheme();
  const fg = on ? t.canvas : t.ink;
  return (
    <Pressable onPress={onPress} accessibilityRole="button" accessibilityState={{ selected: on }} accessibilityLabel={label}
      style={{ flexDirection: 'row', alignItems: 'center', gap: 6, height: 38, paddingHorizontal: 15, borderRadius: 999, backgroundColor: on ? t.ink : t.surface, borderWidth: on ? 0 : 1, borderColor: t.line }}>
      {icon && <Icon name={icon} size={15} color={fg} filled={filled} />}
      <Text style={{ fontFamily: font.s, fontSize: 14, color: fg }}>{label}</Text>
    </Pressable>
  );
}

/** Frame F04: search field with chips (Bu gün, 4,5+, Yaxında, Qiymət), list and map toggle. */
export default function Search() {
  const { t } = useTheme(); const { t: tr } = useI18n(); const ins = useSafeAreaInsets(); const dockPad = useDockInset();
  const [input, setInput] = useState('');
  const [q, setQ] = useState('');
  const [today, setToday] = useState(false);
  const [rated, setRated] = useState(false);
  const [near, setNear] = useState(false);
  const [byPrice, setByPrice] = useState(false);
  // Deep links from the home (Hamısı, categories): ?q=Saç, ?today=1, ?rated=1; `k` changes on every tap so repeated links re-apply.
  const sp = useLocalSearchParams<{ q?: string; today?: string; rated?: string; k?: string }>();
  useEffect(() => { if (!sp.k) return; setInput(sp.q ?? ''); setQ(sp.q ?? ''); setToday(sp.today === '1'); setRated(sp.rated === '1'); }, [sp.k]); // eslint-disable-line react-hooks/exhaustive-deps
  const [mapMode, setMapMode] = useState(false);
  const [fOpen, setFOpen] = useState(false);
  const [pos, setPos] = useState<Pos | null>(null);
  const [salons, setSalons] = useState<SearchSalon[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const [slots, setSlots] = useState<Record<string, string[]>>({});
  const [liked, setLiked] = useState<Record<string, boolean>>({});

  // 300 ms debounce on typing.
  useEffect(() => {
    const id = setTimeout(() => setQ(input.trim()), 300);
    return () => clearTimeout(id);
  }, [input]);

  useEffect(() => {
    let alive = true;
    setFailed(false);
    setSalons(null);
    searchSalons({ q: q || undefined, date: today ? bakuToday() : undefined })
      .then((rows) => { if (alive) setSalons(rows); })
      .catch(() => { if (alive) { setSalons([]); setFailed(true); } });
    return () => { alive = false; };
  }, [q, today, attempt]);

  useEffect(() => {
    let alive = true;
    nextFreeSlots((salons ?? []).map((s) => s.id)).then((m) => { if (alive) setSlots(m); });
    return () => { alive = false; };
  }, [salons]);

  const toggleNear = useCallback(async () => {
    if (near) { setNear(false); return; }
    try {
      const a = await askWithIntro('location');
      if (a.result !== 'granted') { if (a.district) { setInput(a.district); setQ(a.district); } return; }
      const p = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced });
      setPos({ latitude: p.coords.latitude, longitude: p.coords.longitude });
      setNear(true);
    } catch {
      setNear(false);
    }
  }, [near]);

  const distTo = (s: SearchSalon, p: Pos | null) => (p && s.latitude != null && s.longitude != null ? distanceKm(p.latitude, p.longitude, s.latitude, s.longitude) : null);

  const rows = useMemo(() => {
    let r = salons ?? [];
    if (rated) r = r.filter((s) => (s.ratingAverage ?? 0) >= 4.5);
    if (near && pos) r = [...r].sort((a, b) => (distTo(a, pos) ?? 1e9) - (distTo(b, pos) ?? 1e9));
    else if (byPrice) r = [...r].sort((a, b) => (a.minPrice ?? 1e9) - (b.minPrice ?? 1e9));
    return r;
  }, [salons, rated, near, byPrice, pos]);

  const [tk, setTk] = useState<string | null>(getSession()?.token ?? null);
  useEffect(() => onSession((s) => setTk(s?.token ?? null)), []);
  useEffect(() => {
    if (!tk) { setLiked({}); return; }
    let alive = true;
    favoriteIds(tk).then((ids) => { if (alive) setLiked(Object.fromEntries([...ids].map((i) => [i, true]))); }).catch(() => {});
    return () => { alive = false; };
  }, [tk]);
  const toggleLike = useCallback((id: string) => {
    if (!tk) { router.push('/auth' as any); return; }
    let next = false;
    setLiked((prev) => { next = !prev[id]; return { ...prev, [id]: next }; });
    setFavorite(tk, id, next).catch(() => setLiked((prev) => ({ ...prev, [id]: !next })));
  }, [tk]);
  const open = useCallback((id: string) => router.push({ pathname: '/salon/[id]', params: { id } } as any), []);

  const filterSheet = (
    <BottomSheet open={fOpen} onClose={() => setFOpen(false)} radius={28} contentStyle={{ paddingBottom: ins.bottom + 24, gap: 4 }}>
      <Text style={{ fontFamily: font.x, fontSize: 22, color: t.ink, marginBottom: 8 }}>Filtrlər</Text>
      {([['Bu gün boş vaxtı olan', today, setToday], ['Reytinq 4,5+', rated, setRated], ['Qiymətə görə', byPrice, setByPrice]] as const).map(([label, v, set]) => (
        <View key={label} style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', height: 52 }}>
          <Text style={{ fontFamily: font.s, fontSize: 15, color: t.ink }}>{label}</Text>
          <Switch value={v} onValueChange={set} accessibilityLabel={label} trackColor={{ true: t.violet, false: t.line }} />
        </View>
      ))}
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', height: 52 }}>
        <Text style={{ fontFamily: font.s, fontSize: 15, color: t.ink }}>Yaxınlıq</Text>
        <Switch value={near} onValueChange={toggleNear} accessibilityLabel="Yaxınlıq" trackColor={{ true: t.violet, false: t.line }} />
      </View>
    </BottomSheet>
  );

  const header = (
    <View>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, paddingTop: ins.top + 8, paddingBottom: 12 }}>
        <Pressable accessibilityRole="button" accessibilityLabel="Geri" hitSlop={6} onPress={() => { if (router.canGoBack()) router.back(); }}
          style={{ width: 40, height: 40, borderRadius: 20, backgroundColor: t.surface, alignItems: 'center', justifyContent: 'center', boxShadow: `0px 4px 16px rgba(29,23,48,${t.dark ? 0 : 0.2})` }}>
          <Icon name="back" size={20} color={t.ink} />
        </Pressable>
        <View style={{ flex: 1, flexDirection: 'row', alignItems: 'center', gap: 8, height: 46, paddingHorizontal: 14, borderRadius: 999, backgroundColor: t.surface, borderWidth: 1.5, borderColor: t.violet }}>
          <Icon name="search" size={20} color={t.violet} />
          <TextInput value={input} onChangeText={setInput} placeholder={tr('search')} placeholderTextColor={t.muted} accessibilityLabel={tr('search')}
            returnKeyType="search" autoCorrect={false} style={{ flex: 1, fontFamily: font.s, fontSize: 15, color: t.ink, padding: 0 }} />
          {input.length > 0 && (
            <Pressable onPress={() => setInput('')} accessibilityRole="button" accessibilityLabel="Təmizlə" hitSlop={10}
              style={{ width: 22, height: 22, borderRadius: 11, backgroundColor: t.fill2, alignItems: 'center', justifyContent: 'center' }}>
              <Icon name="x" size={12} color={t.ink} />
            </Pressable>
          )}
        </View>
      </View>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginHorizontal: -16 }} contentContainerStyle={{ gap: 8, paddingHorizontal: 16 }}>
        <Chip label="Bu gün" icon="clock" on={today} onPress={() => setToday((v) => !v)} />
        <Chip label="4,5+" icon="star" filled on={rated} onPress={() => setRated((v) => !v)} />
        <Chip label="Yaxında" on={near} onPress={toggleNear} />
        <Chip label="Qiymət" on={byPrice} onPress={() => setByPrice((v) => !v)} />
      </ScrollView>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: 14, marginBottom: 12 }}>
        <Text style={{ flexShrink: 1, fontFamily: font.s, fontSize: 13.5, color: t.muted }}>
          {salons ? `${rows.length} salon${today ? ', bu gün boş vaxtı olan' : ''}` : ' '}
        </Text>
        <View style={{ flexDirection: 'row', gap: 8 }}>
        <Pressable onPress={() => setFOpen(true)} accessibilityRole="button" accessibilityLabel="Filtrlər" hitSlop={6}
          style={{ flexDirection: 'row', alignItems: 'center', gap: 6, height: 32, paddingHorizontal: 12, borderRadius: 999, backgroundColor: t.surface, borderWidth: 1, borderColor: t.line }}>
          <Icon name="sliders" size={16} color={t.ink} />
          <Text style={{ fontFamily: font.s, fontSize: 13, color: t.ink }}>Filtrlər</Text>
        </Pressable>
        <Pressable onPress={() => setMapMode((v) => !v)} accessibilityRole="button" accessibilityLabel={mapMode ? 'Siyahı' : 'Xəritə'} hitSlop={6}
          style={{ flexDirection: 'row', alignItems: 'center', gap: 6, height: 32, paddingHorizontal: 12, borderRadius: 999, backgroundColor: t.surface, borderWidth: 1, borderColor: t.line }}>
          <Icon name={mapMode ? 'grid' : 'map'} size={16} color={t.ink} />
          <Text style={{ fontFamily: font.s, fontSize: 13, color: t.ink }}>{mapMode ? 'Siyahı' : 'Xəritə'}</Text>
        </Pressable>
        </View>
      </View>
    </View>
  );

  const placeholder = salons === null ? (
    <View>{[0, 1].map((i) => <Skeleton key={i} w="100%" h={262} r={26} style={{ marginBottom: 14 }} />)}</View>
  ) : (
    <View style={{ paddingVertical: 40, paddingHorizontal: 12, alignItems: 'center', gap: 8 }}>
      <View style={{ width: 64, height: 64, borderRadius: 20, backgroundColor: t.vsoft, alignItems: 'center', justifyContent: 'center', marginBottom: 6 }}><Icon name="search" size={28} color={t.vtext} /></View>
      <Text style={{ fontFamily: font.x, fontSize: 20, color: t.ink, textAlign: 'center' }}>{failed ? tr('error') : tr('srNone')}</Text>
      {!failed && <Text style={{ fontFamily: font.s, fontSize: 14, lineHeight: 20, color: t.muted, textAlign: 'center' }}>{tr('srNoneText')}</Text>}
      {failed ? <Button size="md" label={tr('srRetry')} onPress={() => setAttempt((n) => n + 1)} style={{ marginTop: 10 }} /> : (
        <>
          {(q || input || today || rated || near || byPrice) ? <Button size="md" label={tr('srClear')} onPress={() => { setInput(''); setQ(''); setToday(false); setRated(false); setNear(false); setByPrice(false); }} style={{ marginTop: 10 }} /> : null}
          <Text style={{ fontFamily: font.b, fontSize: 13, color: t.muted, marginTop: 14 }}>{tr('srTry')}</Text>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, justifyContent: 'center' }}>
            {['Saç', 'Dırnaq', 'Kirpik', 'Barber'].map((c) => (
              <Pressable key={c} onPress={() => { setInput(c); setQ(c); }} accessibilityRole="button" style={{ height: 38, paddingHorizontal: 16, borderRadius: 999, justifyContent: 'center', backgroundColor: t.surface, borderWidth: 1, borderColor: t.line }}>
                <Text style={{ fontFamily: font.b, fontSize: 14, color: t.ink }}>{c}</Text></Pressable>))}
          </View>
        </>
      )}
    </View>
  );

  if (mapMode) {
    const pts = rows.filter((s) => s.latitude != null && s.longitude != null);
    const center = pos ?? (pts[0] ? { latitude: pts[0].latitude!, longitude: pts[0].longitude! } : { latitude: 40.4093, longitude: 49.8671 });
    return (
      <View style={{ flex: 1, backgroundColor: t.canvas, paddingHorizontal: 16 }}>
        {header}{filterSheet}
        <MapPanel style={{ flex: 1, marginBottom: 110 }} center={center} onMarkerPress={open}
          markers={pts.map((s) => ({ id: s.id, latitude: s.latitude!, longitude: s.longitude!, title: s.name, image: s.coverImageUrl ?? s.photos[0] ?? null }))} />
      </View>
    );
  }

  return (
    <FlashList
      style={{ flex: 1, backgroundColor: t.canvas }}
      contentContainerStyle={{ paddingHorizontal: 16, paddingBottom: dockPad }}
      data={salons === null ? [] : rows}
      keyExtractor={(s) => s.id}
      getItemType={() => 'salon'}
      keyboardShouldPersistTaps="handled"
      showsVerticalScrollIndicator={false}
      ListHeaderComponent={<>{header}{filterSheet}</>}
      ListEmptyComponent={placeholder}
      renderItem={({ item }) => (
        <SearchResultCard s={item} slots={slots[item.id]} distanceKm={distTo(item, pos) ?? undefined} liked={!!liked[item.id]} onToggleLike={toggleLike} onPress={open} />
      )}
      extraData={{ liked, slots, pos }}
    />
  );
}
