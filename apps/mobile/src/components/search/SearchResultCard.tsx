import React, { memo } from 'react';
import { View } from 'react-native';
import { Pressable } from '@/components/Pressable';
import { Text } from '@/components/Text';
import { useTheme } from '@/theme/ThemeContext';
import { font } from '@/theme/tokens';
import { Icon } from '@/components/Icon';
import { Photo } from '@/components/ui';
import { km, hhmm, money, PROOF_MIN } from '@/lib/format';
import type { SearchSalon } from '@/lib/api-search';

/** Artifact F04 result card: 3 real photos (2fr + 1fr grid), rating, weekly bookings, next free times. */
export const SearchResultCard = memo(function SearchResultCard({ s, slots, distanceKm, liked, onToggleLike, onPress }: {
  s: SearchSalon; slots: string[] | undefined; distanceKm?: number; liked: boolean; onToggleLike: (id: string) => void; onPress: (id: string) => void;
}) {
  const { t } = useTheme();
  const photos = [0, 1, 2].map((i) => s.photos[i] ?? (i === 0 ? s.coverImageUrl : null));
  const price = s.matchedService ? money(s.matchedService.price, s.currency) : s.minPrice != null ? money(s.minPrice, s.currency) : null;
  const meta =[s.city, distanceKm != null ? km(distanceKm) : null, s.matchedService?.name ?? null].filter(Boolean).join(' · ');
  const times = (slots ?? []).slice(0, 3);
  const more = (slots ?? []).length - times.length;
  return (
    <View style={{ backgroundColor: t.surface, borderRadius: 26, marginBottom: 14, boxShadow: t.dark ? undefined : '0 14px 30px -20px rgba(29,23,48,.45)' } as any}>
      {/* The heart is a sibling of the tap target, not a child: nested buttons are invalid on web. */}
      <Pressable onPress={() => onPress(s.id)} accessibilityRole="button" accessibilityLabel={s.name} style={{ padding: 8 }}>
        <View style={{ height: 178, borderRadius: 20, overflow: 'hidden', flexDirection: 'row', gap: 4 }}>
          <Photo uri={photos[0]} name={s.name} category={s.category} w={390} style={{ flex: 2 }} />
          <View style={{ flex: 1, gap: 4 }}>
            <Photo uri={photos[1]} name={s.name} category={s.category} w={240} style={{ flex: 1 }} />
            <Photo uri={photos[2]} name={s.name} category={s.category} w={240} style={{ flex: 1 }} />
          </View>
          {s.weeklyBookings >= PROOF_MIN && (
            <View style={{ position: 'absolute', left: 10, bottom: 10, flexDirection: 'row', alignItems: 'center', gap: 7, height: 28, paddingLeft: 8, paddingRight: 12, borderRadius: 999, backgroundColor: 'rgba(255,255,255,.95)' }}>
              <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: t.guava }} />
              <Text style={{ fontFamily: font.x, fontSize: 12.5, color: '#b3173f' }}>{`Bu həftə ${s.weeklyBookings} rezerv`}</Text>
            </View>
          )}
        </View>
        <View style={{ paddingHorizontal: 8, paddingTop: 10, paddingBottom: 6 }}>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
            <Text numberOfLines={2} style={{ flex: 1, minWidth: 0, fontFamily: font.x, fontSize: 17.5, letterSpacing: -0.2, color: t.ink }}>{s.name}</Text>
            {s.ratingAverage != null && (
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4, flexShrink: 0 }}>
                <Icon name="star" size={15} color={t.star} filled />
                <Text style={{ fontFamily: font.x, fontSize: 14, color: t.ink }}>{s.ratingAverage.toFixed(1).replace('.', ',')}</Text>
                <Text style={{ fontFamily: font.s, fontSize: 14, color: t.muted }}>{`(${s.reviewCount})`}</Text>
              </View>
            )}
          </View>
          {(!!meta || !!price) && (
            <Text numberOfLines={1} style={{ fontFamily: font.s, fontSize: 13, color: t.muted, marginTop: 2 }}>
              {meta}
              {!!price && <Text style={{ fontFamily: font.x, color: t.ink }}>{meta ? ` · ${price}` : price}</Text>}
            </Text>
          )}
          {times.length > 0 && (
            <View style={{ flexDirection: 'row', gap: 6, marginTop: 10 }}>
              {times.map((x) => (
                <View key={x} style={{ height: 34, paddingHorizontal: 12, borderRadius: 12, backgroundColor: t.vsoft, justifyContent: 'center' }}>
                  <Text style={{ fontFamily: font.x, fontSize: 13.5, color: t.vtext }}>{hhmm(x)}</Text>
                </View>
              ))}
              {more > 0 && (
                <View style={{ height: 34, paddingHorizontal: 6, justifyContent: 'center' }}>
                  <Text style={{ fontFamily: font.x, fontSize: 13.5, color: t.violet }}>{`+${more} vaxt`}</Text>
                </View>
              )}
            </View>
          )}
        </View>
      </Pressable>
      <Pressable haptic hitSlop={12} onPress={() => onToggleLike(s.id)} accessibilityRole="button" accessibilityLabel="Sevimli" accessibilityState={{ selected: liked }}
        style={{ position: 'absolute', top: 5, right: 5, width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center' }}>
        <View style={{ width: 34, height: 34, borderRadius: 17, backgroundColor: t.surface, alignItems: 'center', justifyContent: 'center', boxShadow: `0px 2px 10px rgba(29,23,48,${0.16})` }}>
          <Icon name="heart" size={18} color={liked ? t.guava : t.ink} filled={liked} />
        </View>
      </Pressable>
    </View>
  );
});
