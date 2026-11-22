import React, { memo } from 'react';
import { SvgXml } from 'react-native-svg';
import { ICONS } from '@/theme/iconData';

// Artifact .ic: 20px, no fill, stroke currentColor 2, round caps/joins.
export const Icon = memo(function Icon({ name, size = 20, color = '#000', filled = false }: { name: string; size?: number; color?: string; filled?: boolean }) {
  const d = ICONS[name];
  if (!d) return null;
  const xml = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${d.vb}" fill="${filled ? color : 'none'}" stroke="${color}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${d.inner.replace(/currentColor/g, color)}</svg>`;
  return <SvgXml xml={xml} width={size} height={size} />;
});
