import React, { memo } from 'react';
import Svg, { Path } from 'react-native-svg';
import { ICONS } from '@/theme/iconData';

/** Phosphor Icons (MIT) - `regular` for rest, `fill` for active/selected. Only the used paths live in theme/iconData.ts.
 *  API unchanged: name (a legacy "-f" suffix also means fill), size (16/20/24/26), colour, filled. */
export type IconName = string;
export const Icon = memo(function Icon({ name, size = 20, color = '#000', filled = false, bold = false }: { name: IconName; size?: number; color?: string; filled?: boolean; bold?: boolean }) {
  const fill = filled || name.endsWith('-f');
  const d = ICONS[fill ? name.replace(/-f$/, '') : name];
  if (!d) return null;
  // bold: regular outline thickened (for glyphs whose fill weight turns to a blob at small size, e.g. the magnifier)
  if (bold) return <Svg width={size} height={size} viewBox="0 0 256 256"><Path d={d[0]} fill={color} stroke={color} strokeWidth={8} strokeLinejoin="round" strokeLinecap="round" /></Svg>;
  return <Svg width={size} height={size} viewBox="0 0 256 256"><Path d={d[fill ? 1 : 0]} fill={color} /></Svg>;
});
