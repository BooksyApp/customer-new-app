import React, { memo, useMemo, useState } from 'react';
import { ScrollView, View } from 'react-native';
import { Pressable } from '@/components/Pressable';
import { Text } from '@/components/Text';
import { useTheme } from '@/theme/ThemeContext';
import { font } from '@/theme/tokens';
import { Icon } from '@/components/Icon';
import { Photo } from '@/components/ui';
import { azDate } from '@/lib/format';
import type { SalonReview } from '@/lib/api-salon';
import { moderate, useBlocks } from '@/lib/moderation';

const ReviewCard = memo(function ReviewCard({ r, salonName }: { r: SalonReview; salonName: string }) {
  const { t } = useTheme();
  return (
    <View style={{ paddingVertical: 14, borderBottomWidth: 1, borderBottomColor: t.line }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
        <Photo uri={r.staffAvatarUrl} name={r.authorName ?? ''} w={72} style={{ width: 36, height: 36, borderRadius: 18 }} />
        <View style={{ flex: 1 }}>
          <Text style={{ fontFamily: font.b, fontSize: 14, color: t.ink }}>{r.authorName ?? ''}</Text>
          <View style={{ flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', marginTop: 1 }}>
            <View style={{ flexDirection: 'row', gap: 1 }}>
              {[0, 1, 2, 3, 4].map((i) => (
                <Icon key={i} name="star" size={12} color={i < r.rating ? t.star : t.line} filled={i < r.rating} />
              ))}
            </View>
            <Text style={{ fontFamily: font.s, fontSize: 12, color: t.muted }}>
              {(() => { const sub = [r.createdAt ? azDate(r.createdAt) : null, r.staffName].filter(Boolean).join(' · '); return sub ? ` · ${sub}` : ''; })()}
            </Text>
          </View>
        </View>
        {/* Guideline 1.2: report the review or hide its author */}
        <Pressable onPress={() => moderate({ type: 'REVIEW', id: r.id, authorName: r.authorName })} accessibilityRole="button" accessibilityLabel="Şikayət et"
          hitSlop={10} style={{ width: 32, height: 32, borderRadius: 16, alignItems: 'center', justifyContent: 'center' }}>
          <Icon name="dots" size={18} color={t.muted} />
        </Pressable>
      </View>
      {!!r.comment && <Text style={{ fontFamily: font.m, fontSize: 14, color: t.ink, marginTop: 8, lineHeight: 20 }}>{r.comment}</Text>}
      {r.photos.length > 0 && (
        <View style={{ flexDirection: 'row', gap: 6, marginTop: 10, height: 132 }}>
          <Photo uri={r.photos[0]} name={r.authorName ?? ''} w={480} style={{ flex: r.photos.length > 1 ? 1.4 : 1, borderRadius: 14 }} />
          {r.photos[1] && <Photo uri={r.photos[1]} name={r.authorName ?? ''} w={320} style={{ flex: 1, borderRadius: 14 }} />}
        </View>
      )}
      {!!r.reply && (
        <View style={{ marginTop: 10, padding: 10, borderRadius: 14, backgroundColor: t.fill }}>
          <Text style={{ fontFamily: font.b, fontSize: 12, color: t.ink, marginBottom: 2 }}>{`${salonName} cavab verdi`}</Text>
          <Text style={{ fontFamily: font.m, fontSize: 12.5, color: t.ink, lineHeight: 18 }}>{r.reply}</Text>
        </View>
      )}
    </View>
  );
});

/** Artifact F15: rating distribution, photo filter, review cards with the salon's reply under them. */
export function ReviewsTab({ reviews, salonName, ratingAverage, reviewCount }: { reviews: SalonReview[]; salonName: string; ratingAverage: number | null; reviewCount: number }) {
  const { t } = useTheme();
  const [withPhotos, setWithPhotos] = useState(false);
  const hidden = useBlocks().reviews;
  if (hidden.size) reviews = reviews.filter((r) => !hidden.has(r.id));
  // With every review loaded the mean of them is the truth (one decimal: 4,5, never a rounded 5).
  const headline = reviews.length > 0 && reviews.length >= reviewCount ? reviews.reduce((a, r) => a + r.rating, 0) / reviews.length : ratingAverage;
  const withPhotoCount = reviews.filter((r) => r.photos.length > 0).length;
  const rows = withPhotos ? reviews.filter((r) => r.photos.length > 0) : reviews;
  // Bars use the reviews loaded for this page, not the full rating histogram.
  const dist = useMemo(() => [5, 4, 3, 2, 1].map((n) => ({ n, share: reviews.length ? reviews.filter((r) => r.rating === n).length / reviews.length : 0 })), [reviews]);

  return (
    <View>
      <View style={{ flexDirection: 'row', gap: 16, alignItems: 'center', padding: 14, borderRadius: 20, backgroundColor: t.surface, marginTop: 12 }}>
        <View>
          <Text style={{ fontFamily: font.x, fontSize: 46, letterSpacing: -1.8, lineHeight: 50, color: t.ink }}>{headline != null ? headline.toFixed(1).replace('.', ',') : '—'}</Text>
          <Text style={{ fontFamily: font.s, fontSize: 12, color: t.muted, marginTop: 6 }}>{`${reviewCount} rəy`}</Text>
        </View>
        <View style={{ flex: 1, gap: 5 }}>
          {dist.map((d) => (
            <View key={d.n} style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
              <Text style={{ width: 10, fontFamily: font.s, fontSize: 11.5, color: t.muted }}>{d.n}</Text>
              <View style={{ flex: 1, height: 6, borderRadius: 3, backgroundColor: t.fill2, overflow: 'hidden' }}>
                <View style={{ width: `${Math.round(d.share * 100)}%`, height: 6, backgroundColor: t.star }} />
              </View>
            </View>
          ))}
        </View>
      </View>

      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginHorizontal: -16, marginTop: 12 }} contentContainerStyle={{ gap: 8, paddingHorizontal: 16 }}>
        <Pressable onPress={() => setWithPhotos((v) => !v)} accessibilityRole="button" accessibilityState={{ selected: withPhotos }}
          style={{ flexDirection: 'row', alignItems: 'center', gap: 6, height: 38, paddingHorizontal: 15, borderRadius: 999, backgroundColor: withPhotos ? t.ink : t.surface, borderWidth: withPhotos ? 0 : 1, borderColor: t.line }}>
          <Icon name="img" size={15} color={withPhotos ? t.canvas : t.ink} />
          <Text style={{ fontFamily: font.s, fontSize: 14, color: withPhotos ? t.canvas : t.ink }}>{`Fotolu · ${withPhotoCount}`}</Text>
        </Pressable>
      </ScrollView>

      <View style={{ marginTop: 4 }}>
        {rows.map((r) => <ReviewCard key={r.id} r={r} salonName={salonName} />)}
      </View>
    </View>
  );
}
