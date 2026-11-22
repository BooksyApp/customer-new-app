import React from 'react';
import { View } from 'react-native';
import { Photo } from '@/components/ui';
import type { GalleryItem } from '@/lib/api-salon';

/** Artifact F17 grid, inline in the İşlər tab (no lightbox yet). */
export function GalleryTab({ items, name }: { items: GalleryItem[]; name: string }) {
  return (
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 4, marginTop: 14 }}>
      {items.map((g) => (
        <Photo key={g.id} uri={g.url} name={name} w={320} style={{ width: '32.8%', aspectRatio: 1, borderRadius: 10 }} />
      ))}
    </View>
  );
}
