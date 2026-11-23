import React, { memo } from 'react';
import { SvgAst, parse } from 'react-native-svg';
import { ICONS } from '@/theme/iconData';

// Artifact .ic (nav v2): stroke 1.75 (1.9 for the duotone "-f" active variants), round caps/joins.
// Parsed SVG ASTs are cached per name+colour+fill, so lists of cards do not re-parse XML on every mount.
const cache = new Map<string, any>();
function ast(name: string, color: string, filled: boolean) {
  const key = `${name}|${color}|${filled ? 1 : 0}`;
  let a = cache.get(key);
  if (!a) {
    const d = ICONS[name]; if (!d) return null;
    a = parse(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="${d.vb}" fill="${filled ? color : 'none'}" stroke="${color}" stroke-width="${name.endsWith('-f') ? 1.9 : 1.75}" stroke-linecap="round" stroke-linejoin="round">${d.inner.replace(/currentColor/g, color)}</svg>`);
    cache.set(key, a);
  }
  return a;
}
export const Icon = memo(function Icon({ name, size = 20, color = '#000', filled = false }: { name: string; size?: number; color?: string; filled?: boolean }) {
  const a = ast(name, color, filled);
  return a ? <SvgAst ast={a} width={size} height={size} /> : null;
});
