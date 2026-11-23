import React from 'react';
import { useWindowDimensions, View } from 'react-native';
import { Pressable } from '@/components/Pressable';
import { Photo } from '@/components/ui';
import type { GalleryItem } from '@/lib/api-salon';

/** Artifact F17 mosaic: 3 columns, 4px gap, 124px cells; every 1st and 5th of each 9 photos spans two rows. Full-bleed (width = screen). */
export function GalleryMosaic({ items, name, width, onOpen }: { items: GalleryItem[]; name: string; width: number; onOpen: (index: number) => void }) {
  const cell = (width - 8) / 3;
  const rowH = 124;
  const occ: boolean[][] = [];
  const placed = items.map((g, i) => {
    const rs = i % 9 === 0 || i % 9 === 4 ? 2 : 1;
    for (let r = 0; ; r++) {
      for (let c = 0; c < 3; c++) {
        let free = true;
        for (let y = r; y < r + rs; y++) if (occ[y]?.[c]) { free = false; break; }
        if (!free) continue;
        for (let y = r; y < r + rs; y++) { occ[y] = occ[y] ?? []; occ[y][c] = true; }
        return { g, i, r, c, rs };
      }
    }
  });
  const rows = placed.reduce((m, p) => Math.max(m, p.r + p.rs), 0);
  return (
    <View style={{ width, height: rows * (rowH + 4) - 4, marginLeft: -16, marginTop: 14 }}>
      {placed.map(({ g, i, r, c, rs }) => (
        <Pressable key={g.id} onPress={() => onOpen(i)} accessibilityRole="button" accessibilityLabel={g.title ?? name}
          style={{ position: 'absolute', left: c * (cell + 4), top: r * (rowH + 4), width: cell, height: rs * rowH + (rs - 1) * 4 }}>
          <Photo uri={g.url} name={name} w={400} style={{ flex: 1 }} />
        </Pressable>
      ))}
    </View>
  );
}

/** İşlər tab: the F17 mosaic inline; a tap opens the gallery screen at that photo. */
export function GalleryTab({ items, name, onOpen }: { items: GalleryItem[]; name: string; onOpen: (index: number) => void }) {
  const { width } = useWindowDimensions();
  return <GalleryMosaic items={items} name={name} width={width} onOpen={onOpen} />;
}
