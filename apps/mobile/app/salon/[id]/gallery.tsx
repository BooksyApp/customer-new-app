import React, { useEffect, useMemo, useRef, useState } from 'react';
import { FlatList, Modal, ScrollView, Share, View, useWindowDimensions } from 'react-native';
import { Pressable } from '@/components/Pressable';
import { Text } from '@/components/Text';
import { router, useLocalSearchParams } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTheme } from '@/theme/ThemeContext';
import { font } from '@/theme/tokens';
import { Icon } from '@/components/Icon';
import { Photo } from '@/components/ui';
import { GalleryMosaic } from '@/components/salon/GalleryTab';
import { getGallery, getSalon, type GalleryItem } from '@/lib/api-salon';

const circle = { width: 40, height: 40, borderRadius: 20, alignItems: 'center' as const, justifyContent: 'center' as const };

/** Artifact F17 (İşlər: category chips + mosaic) and F18 (lightbox: paging, thumbnails, close). */
export default function GalleryScreen() {
  const { id: rawId, index } = useLocalSearchParams<{ id: string; index?: string }>();
  const id = String(rawId ?? '');
  const { t } = useTheme(); const ins = useSafeAreaInsets(); const { width } = useWindowDimensions();
  const [name, setName] = useState('');
  const [items, setItems] = useState<GalleryItem[] | null>(null);
  const [chip, setChip] = useState<string | null>(null);
  const [lb, setLb] = useState<number | null>(index != null && index !== '' ? Number(index) : null);
  const listRef = useRef<FlatList<GalleryItem>>(null);

  useEffect(() => {
    let alive = true;
    getGallery(id).then((g) => { if (alive) setItems(g); });
    getSalon(id).then((s) => { if (alive) setName(s.name); }).catch(() => {});
    return () => { alive = false; };
  }, [id]);

  const groups = useMemo(() => {
    const m = new Map<string, number>();
    (items ?? []).forEach((g) => { if (g.serviceName) m.set(g.serviceName, (m.get(g.serviceName) ?? 0) + 1); });
    return [...m.entries()];
  }, [items]);
  const shown = useMemo(() => (items ?? []).filter((g) => !chip || g.serviceName === chip), [items, chip]);
  const cur = lb != null ? shown[lb] : undefined;

  return (
    <View style={{ flex: 1, backgroundColor: t.canvas, paddingTop: ins.top }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 16, height: 48 }}>
        <Pressable onPress={() => { if (router.canGoBack()) router.back(); }} accessibilityRole="button" accessibilityLabel="Geri" style={{ width: 44, height: 44, alignItems: 'center', justifyContent: 'center' }}>
          <View style={[circle, { backgroundColor: t.surface }]}><Icon name="back" size={20} color={t.ink} /></View>
        </Pressable>
        <View style={{ alignItems: 'center' }}>
          <Text style={{ fontFamily: font.x, fontSize: 15, color: t.ink }}>İşlər</Text>
          <Text style={{ fontFamily: font.s, fontSize: 12, color: t.muted }}>{`${name} · ${items?.length ?? 0} foto`}</Text>
        </View>
        <View style={{ width: 44 }} />
      </View>

      {groups.length > 0 && (
        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ flexGrow: 0 }} contentContainerStyle={{ gap: 8, paddingHorizontal: 16, paddingVertical: 6, marginBottom: 6 }}>
          {[[null, items?.length ?? 0] as const, ...groups].map(([label, n]) => {
            const on = chip === label;
            return (
              <Pressable key={label ?? 'all'} onPress={() => setChip(label)} accessibilityRole="button" accessibilityState={{ selected: on }}
                style={{ height: 38, justifyContent: 'center', paddingHorizontal: 15, borderRadius: 999, backgroundColor: on ? t.ink : t.surface, borderWidth: on ? 0 : 1, borderColor: t.line }}>
                <Text style={{ fontFamily: font.s, fontSize: 14, color: on ? t.canvas : t.ink }}>{label ? `${label} · ${n}` : 'Hamısı'}</Text>
              </Pressable>
            );
          })}
        </ScrollView>
      )}

      <ScrollView contentContainerStyle={{ paddingHorizontal: 16, paddingBottom: ins.bottom + 24 }} showsVerticalScrollIndicator={false}>
        <GalleryMosaic items={shown} name={name} width={width} onOpen={setLb} />
      </ScrollView>

      <Modal visible={lb != null} animationType="fade" onRequestClose={() => setLb(null)}>
        <View style={{ flex: 1, backgroundColor: '#0b0910' }}>
          <View style={{ position: 'absolute', top: ins.top + 4, left: 16, right: 16, zIndex: 5, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
            <Pressable onPress={() => setLb(null)} accessibilityRole="button" accessibilityLabel="Bağla" style={{ width: 44, height: 44, alignItems: 'center', justifyContent: 'center' }}>
              <View style={[circle, { backgroundColor: 'rgba(255,255,255,.14)' }]}><Icon name="x" size={20} color="#fff" /></View>
            </Pressable>
            <Text style={{ fontFamily: font.b, fontSize: 15, color: '#fff' }}>{lb != null && shown.length ? `${lb + 1} / ${shown.length}` : ''}</Text>
            <Pressable onPress={() => { Share.share({ message: name }).catch(() => {}); }} accessibilityRole="button" accessibilityLabel="Paylaş" style={{ width: 44, height: 44, alignItems: 'center', justifyContent: 'center' }}>
              <View style={[circle, { backgroundColor: 'rgba(255,255,255,.14)' }]}><Icon name="share" size={20} color="#fff" /></View>
            </Pressable>
          </View>

          {lb != null && shown.length > 0 && (
            <FlatList ref={listRef} horizontal pagingEnabled data={shown} keyExtractor={(g) => g.id} initialScrollIndex={lb} showsHorizontalScrollIndicator={false}
              getItemLayout={(_, i) => ({ length: width, offset: width * i, index: i })}
              onMomentumScrollEnd={(e) => setLb(Math.round(e.nativeEvent.contentOffset.x / width))}
              style={{ position: 'absolute', top: 110, left: 0, width, height: 520 }}
              renderItem={({ item }) => <Photo uri={item.url} name={name} w={800} style={{ width, height: 520 }} />} />
          )}

          {cur && (
            <View style={{ position: 'absolute', top: 646, left: 16, right: 16 }}>
              {!!cur.title && !!cur.serviceName && (
                <View style={{ flexDirection: 'row', marginBottom: 8 }}>
                  <View style={{ height: 24, justifyContent: 'center', paddingHorizontal: 9, borderRadius: 999, backgroundColor: 'rgba(255,255,255,.2)' }}>
                    <Text style={{ fontFamily: font.b, fontSize: 11.5, color: '#fff' }}>{cur.serviceName}</Text>
                  </View>
                </View>
              )}
              <Text numberOfLines={2} style={{ fontFamily: font.x, fontSize: 22, letterSpacing: -0.4, color: '#fff' }}>{cur.title ?? cur.serviceName ?? name}</Text>
              <FlatList horizontal showsHorizontalScrollIndicator={false} data={shown} keyExtractor={(g) => g.id} style={{ marginTop: 12 }} contentContainerStyle={{ gap: 6 }}
                getItemLayout={(_, i) => ({ length: 52, offset: 52 * i, index: i })}
                renderItem={({ item, index: i }) => (
                  <Pressable onPress={() => { setLb(i); listRef.current?.scrollToIndex({ index: i, animated: true }); }} accessibilityRole="button" accessibilityLabel={item.title ?? name} accessibilityState={{ selected: i === lb }}
                    style={{ width: 46, height: 46, borderRadius: 10, overflow: 'hidden', opacity: i === lb ? 1 : 0.55, borderWidth: i === lb ? 2 : 0, borderColor: '#fff' }}>
                    <Photo uri={item.url} name={name} w={120} style={{ flex: 1 }} />
                  </Pressable>
                )} />
            </View>
          )}
        </View>
      </Modal>
    </View>
  );
}
