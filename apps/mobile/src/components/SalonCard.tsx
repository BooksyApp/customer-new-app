import React, { memo } from 'react';
import { View } from 'react-native';
import { Pressable } from '@/components/Pressable';
import { Text } from '@/components/Text';
import { router } from 'expo-router';
import { useTheme } from '@/theme/ThemeContext';
import { cardShadow, font } from '@/theme/tokens';
import { Photo } from './ui';
import { Icon } from './Icon';
import type { Salon } from '@/lib/api';

export const SalonCard = memo(function SalonCard({ s, width = 240, badge }: { s: Salon; width?: number; badge?: string }) {
  const { t } = useTheme();
  const img = s.photos[0] ?? s.coverImageUrl;
  return (
    <Pressable onPress={() => router.push({ pathname: '/salon/[id]', params: { id: s.id } } as any)} accessibilityRole="button" accessibilityLabel={s.name}
      style={[{ width, borderRadius: 20, backgroundColor: t.surface, overflow: 'hidden' }, cardShadow]}>
      <View>
        <Photo uri={img} name={s.name} category={s.category} w={width} style={{ height: width * 0.62 }} />
        {badge ? <View style={{ position: 'absolute', top: 10, left: 10, paddingHorizontal: 10, height: 26, borderRadius: 13, backgroundColor: '#fff', justifyContent: 'center' }}><Text style={{ fontFamily: font.b, fontSize: 12, color: '#1d1730' }}>{badge}</Text></View> : null}
      </View>
      <View style={{ padding: 12, gap: 3 }}>
        <Text numberOfLines={1} style={{ fontFamily: font.x, fontSize: 15, color: t.ink, letterSpacing: -0.2 }}>{s.name}</Text>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 5 }}>
          {s.ratingAverage != null && <><Icon name="star" size={13} color={t.star} filled /><Text style={{ fontFamily: font.b, fontSize: 12.5, color: t.ink }}>{s.ratingAverage.toFixed(1).replace('.', ',')}</Text></>}
          <Text numberOfLines={1} style={{ fontFamily: font.s, fontSize: 12.5, color: t.muted, flexShrink: 1 }}>{[s.city, s.minPrice != null ? `${s.minPrice} ${s.currency ?? ''}`.trim() : null].filter(Boolean).join(' · ')}</Text>
        </View>
      </View>
    </Pressable>
  );
});
