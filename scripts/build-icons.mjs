#!/usr/bin/env node
// One source of truth for icons: packages/shared/icons/svg/<name>.svg (+ <name>-bold.svg).
// Generates: mobile iconData.ts, web sprite + typed module, manifest usage, dist/icons-all.svg.
// `--catalog` additionally rewrites the F69 block + the i-* sprite inside the design artifact (local only).
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const LIB = path.join(ROOT, 'packages/shared/icons');
const SVG = path.join(LIB, 'svg');
const OUT = {
  mobile: path.join(ROOT, 'apps/mobile/src/theme/iconData.ts'),
  sprite: path.join(ROOT, 'apps/web/public/icons/sprite.svg'),
  webTs: path.join(ROOT, 'apps/web/src/lib/icons.generated.ts'),
  all: path.join(LIB, 'dist/icons-all.svg'),
  manifest: path.join(LIB, 'icons.manifest.json'),
};
const ARTIFACT = path.resolve(ROOT, '../artifacts/app-redesign-final-v2/index.html');
const fail = (m) => { console.error(`\nicons: ${m}\n`); process.exit(1); };
const num = (s) => Number(s);

// ---- parse + validate one svg file -> { d, evenodd } ----
function parse(file) {
  const src = fs.readFileSync(file, 'utf8');
  const rel = path.relative(ROOT, file);
  const root = /<svg\b([^>]*)>/.exec(src);
  if (!root) fail(`${rel}: no <svg> element`);
  const vb = /viewBox="([^"]*)"/.exec(root[1]);
  if (!vb || vb[1].trim().replace(/\s+/g, ' ') !== '0 0 24 24') fail(`${rel}: viewBox must be "0 0 24 24" (found ${vb ? `"${vb[1]}"` : 'none'})`);
  if (/\s(width|height)="/.test(root[1])) fail(`${rel}: remove width/height from <svg> (size is set by the app)`);
  const bad = [...src.matchAll(/\b(fill|stroke|color|stop-color)\s*[=:]\s*"?'?\s*([^"';\s>]+)/g)].find((m) => !['none', 'currentColor', 'inherit'].includes(m[2]));
  if (bad) fail(`${rel}: hard-coded colour "${bad[0].trim()}"; use currentColor (or fill="none")`);
  const body = src.slice(root[0].length);
  const ds = []; let evenodd = false; let n = 0;
  for (const m of body.matchAll(/<(\w+)\b([^>]*?)\/?>/g)) {
    const [, tag, a] = m;
    if (tag === 'path') { const d = /\sd="([^"]+)"/.exec(a); if (!d) fail(`${rel}: <path> without d`); ds.push(d[1].trim()); if (/evenodd/.test(a)) evenodd = true; n++; }
    else if (tag === 'circle') { const g = (k) => num(new RegExp(`\\s${k}="([^"]+)"`).exec(a)?.[1]); const r = g('r'), cx = g('cx'), cy = g('cy'); ds.push(`M${cx - r} ${cy}a${r} ${r} 0 1 0 ${2 * r} 0a${r} ${r} 0 1 0 ${-2 * r} 0`); n++; }
    else if (tag === 'line') { const g = (k) => num(new RegExp(`\\s${k}="([^"]+)"`).exec(a)?.[1] ?? 0); ds.push(`M${g('x1')} ${g('y1')}L${g('x2')} ${g('y2')}`); n++; }
    else if (!['g', 'svg', 'title', 'desc'].includes(tag)) fail(`${rel}: unsupported <${tag}>; convert it to a <path> (Figma: Outline stroke / Flatten)`);
  }
  if (!n) fail(`${rel}: no shapes`);
  return { d: ds.join(' '), evenodd };
}

// ---- read library ----
const files = fs.readdirSync(SVG).filter((f) => f.endsWith('.svg')).sort();
const names = [...new Set(files.map((f) => f.replace(/(-bold)?\.svg$/, '')))].sort();
const icons = {};
for (const n of names) {
  if (!files.includes(`${n}.svg`)) fail(`${n}-bold.svg has no ${n}.svg`);
  const r = parse(path.join(SVG, `${n}.svg`));
  const b = files.includes(`${n}-bold.svg`) ? parse(path.join(SVG, `${n}-bold.svg`)) : null;
  icons[n] = { r: r.d, b: b ? b.d : null, ev: b ? b.evenodd : false };
}

// ---- usage scan (static literals only) ----
const walk = (dir, out = []) => { if (!fs.existsSync(dir)) return out; for (const e of fs.readdirSync(dir, { withFileTypes: true })) { if (['node_modules', '.next', 'dist'].includes(e.name)) continue; const p = path.join(dir, e.name); e.isDirectory() ? walk(p, out) : /\.(tsx?|html)$/.test(e.name) && out.push(p); } return out; };
const roots = ['apps/mobile/app', 'apps/mobile/src', 'apps/web/src'].flatMap((r) => walk(path.join(ROOT, r)));
const skip = (f) => /iconData\.ts$|icons\.generated\.ts$|Sprite\.tsx$/.test(f);
// web Icon.tsx uses its own legacy names; map them onto library names
const ALIAS = { compass: 'home', looks: 'spark', right: 'chev', left: 'back', down: 'chevd' };
const used = Object.fromEntries(names.map((n) => [n, new Set()])); const unknown = new Map();
const screen = (f) => { const r = path.relative(ROOT, f).replace(/^apps\//, '').replace(/\.(tsx?|html)$/, ''); const sp = /spec-html\/(W\d+)/.exec(r); return sp ? `web:${sp[1]}` : r.replace(/^(mobile|web)\//, '$1:'); };
for (const f of roots) {
  if (skip(f)) continue;
  const t = fs.readFileSync(f, 'utf8'); const web = f.includes('apps/web');
  const pats = [/<Icon\s+name="([a-z0-9-]+?)(-f)?"/g, /\bicon[=:]\s*["'{]+\s*["']?([a-z0-9]+)["']/g, /\bicon: '([a-z0-9]+)'/g, /#i-([a-z0-9]+?)(?:-f)?["']/g];
  if (web) pats.push(/<Icon\s+n="([a-z0-9]+)"/g, /<Ic\s+n="([a-z0-9]+)"/g);
  for (const re of pats) for (const m of t.matchAll(re)) { let n = m[1]; if (web && ALIAS[n]) n = ALIAS[n]; if (used[n]) used[n].add(screen(f)); else if (/Icon\s+name=|#i-|<Icon\s+n=|<Ic\s+n=/.test(m[0])) unknown.set(n, (unknown.get(n) ?? new Set()).add(screen(f))); }
}
if (unknown.size) fail(`icons used in code but missing from the library: ${[...unknown].map(([n, s]) => `${n} (${[...s][0]})`).join(', ')}\nAdd packages/shared/icons/svg/${[...unknown.keys()][0]}.svg`);

// ---- manifest ----
const prev = fs.existsSync(OUT.manifest) ? JSON.parse(fs.readFileSync(OUT.manifest, 'utf8')) : { icons: [] };
const prevBy = Object.fromEntries(prev.icons.map((i) => [i.name, i]));
const NAV = { home: 'Kəşf', search: 'Axtar', spark: 'Görünüşlər', cal: 'Rezervlər', user: 'Mən' };
const manifest = {
  license: 'Solar Icon Set by 480 Design (figma.com/community/file/1166831539721848736), licensed CC BY 4.0',
  nav: Object.keys(NAV).map((n) => ({ name: n, label: NAV[n] })),
  icons: names.map((n) => ({ name: n, regular: `svg/${n}.svg`, bold: icons[n].b ? `svg/${n}-bold.svg` : null, category: NAV[n] ? 'nav' : (prevBy[n]?.category ?? 'other'), usedIn: [...used[n]].sort() })),
};
const write = (p, s) => { fs.mkdirSync(path.dirname(p), { recursive: true }); fs.writeFileSync(p, s); };
write(OUT.manifest, JSON.stringify(manifest, null, 2) + '\n');

// ---- mobile ----
let ts = `// GENERATED by scripts/build-icons.mjs from packages/shared/icons/svg - do not edit; run \`npm run icons\`.
// Solar Icon Set by 480 Design (https://www.figma.com/community/file/1166831539721848736), licensed CC BY 4.0.
// [rest, active, noBold] path data, viewBox 0 0 24 24. Rest = stroke 1.5 round caps/joins, no fill.
// Active = filled Bold twin (evenodd); noBold=1: no Bold file exists, the rest glyph is stroked again in the active colour.
export const ICONS: Record<string, [string, string, 0 | 1]> = {\n`;
for (const n of names) ts += `  ${JSON.stringify(n)}: [${JSON.stringify(icons[n].r)}, ${JSON.stringify(icons[n].b ?? icons[n].r)}, ${icons[n].b ? 0 : 1}],\n`;
write(OUT.mobile, ts + '};\n');

// ---- web ----
const STROKE = 'fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"';
const sym = (id, n, on, pre = 'i-') => (on && icons[n].b ? `<symbol id="${pre}${id}" viewBox="0 0 24 24"><path d="${icons[n].b}" fill="currentColor" stroke="none" fill-rule="evenodd"/></symbol>` : `<symbol id="${pre}${id}" viewBox="0 0 24 24"><path d="${icons[n].r}" ${STROKE}/></symbol>`);
const symbols = names.flatMap((n) => [sym(n, n, false), sym(`${n}-f`, n, true)]);
const sprite = `<svg xmlns="http://www.w3.org/2000/svg" width="0" height="0" style="position:absolute" aria-hidden="true">\n  <!-- GENERATED by scripts/build-icons.mjs. Solar Icon Set by 480 Design, CC BY 4.0. i-NAME = Broken stroke, i-NAME-f = Bold twin -->\n  ${symbols.join('\n  ')}\n</svg>\n`;
write(OUT.sprite, sprite);
write(OUT.webTs, `// GENERATED by scripts/build-icons.mjs from packages/shared/icons/svg - do not edit; run \`npm run icons\`.
export const ICON_NAMES = ${JSON.stringify(names)} as const;
export type IconName = (typeof ICON_NAMES)[number];
/** [rest, bold | null] path data, viewBox 24 (rest is stroked 1.5, bold is filled evenodd). */
export const ICON_PATHS: Record<IconName, [string, string | null]> = ${JSON.stringify(Object.fromEntries(names.map((n) => [n, [icons[n].r, icons[n].b]])))};
/** Inline sprite for <Sprite /> (same ids as public/icons/sprite.svg). */
export const SPRITE = ${JSON.stringify(sprite.replace(/\n\s*<!--.*?-->/, ''))};
`);

// ---- dist/icons-all.svg (open in a browser) ----
const COLS = 8, CW = 120, CH = 112;
const cells = names.map((n, i) => { const x = (i % COLS) * CW + 12, y = Math.floor(i / COLS) * CH + 12;
  return `<g transform="translate(${x} ${y})"><title>${n}</title><use href="#a-${n}" x="14" y="4" width="32" height="32"/><use href="#a-${n}-f" x="58" y="4" width="32" height="32" style="color:#4a2fc4"/><text x="52" y="62" text-anchor="middle" font-family="sans-serif" font-size="11" fill="#1d1730">${n}</text><text x="52" y="76" text-anchor="middle" font-family="sans-serif" font-size="9" fill="#8a8399">${icons[n].b ? 'regular · bold' : 'regular only'}</text></g>`; });
const H = Math.ceil(names.length / COLS) * CH + 56;
write(OUT.all, `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${COLS * CW + 24} ${H}" width="${COLS * CW + 24}" height="${H}" style="color:#352e48;background:#fbf7f2">\n<!-- ${manifest.license}. ${names.length} icons. Each cell: regular (left) and bold (right). -->\n<defs>${names.flatMap((n) => [sym(n, n, false, 'a-'), sym(`${n}-f`, n, true, 'a-')]).join('')}</defs>\n<text x="12" y="${H - 18}" font-family="sans-serif" font-size="11" fill="#8a8399">${manifest.license}</text>\n${cells.join('\n')}\n</svg>\n`);

// ---- artifact catalogue (F69) + i-* sprite, local only ----
if (process.argv.includes('--catalog')) {
  if (!fs.existsSync(ARTIFACT)) fail(`artifact not found: ${ARTIFACT}`);
  let h = fs.readFileSync(ARTIFACT, 'utf8');
  h = h.replace(/<symbol id="i-([a-z0-9-]+)" viewBox="0 0 24 24">.*?<\/symbol>/gs, (m, id) => { const b = id.replace(/-f$/, ''); return icons[b] ? sym(id, b, id.endsWith('-f')) : m; });
  const CATS = ['nav', ...[...new Set(manifest.icons.map((i) => i.category))].filter((c) => c !== 'nav').sort()];
  const LAB = { nav: 'Nav (qurucunun 5 seçimi)', action: 'Əməliyyat', status: 'Status və məlumat', social: 'Sosial', commerce: 'Ticarət və xidmət', place: 'Yer və media', system: 'Sistem', other: 'Digər' };
  const ic = (n, on, s) => `<svg width="${s}" height="${s}" fill="none"><use href="#ic-${n}${on ? '-f' : ''}"/></svg>`;
  const cell = (i) => `<div class="n9c"><b>${i.name}</b><div class="n9r"><span class="n9l">${ic(i.name, 0, 24)}${ic(i.name, 1, 24)}</span><span class="n9d">${ic(i.name, 0, 48)}${ic(i.name, 1, 48)}</span></div><em>${i.bold ? '' : 'Bold yoxdur · '}${i.usedIn.length ? i.usedIn.slice(0, 4).join(', ') + (i.usedIn.length > 4 ? ` +${i.usedIn.length - 4}` : '') : 'istifadə yoxdur'}</em></div>`;
  const block = `<!-- ICONS-CATALOG:START (generated by scripts/build-icons.mjs --catalog) -->
<style>#f69{width:100%!important;max-width:1400px!important;display:block!important;flex:none!important}.n9{--c:#352e48;--a:#4a2fc4;display:grid;gap:10px}.n9 .dk{background:#262034;--c:#c4bdd8;--a:#ebe5ff;border-radius:16px;padding:10px}.n9 .lt{background:#fbf7f2;border-radius:16px;padding:10px;border:1px solid #e3dace}.n9 h4{margin:14px 0 8px;font-size:14px}.n9g{display:grid;grid-template-columns:repeat(auto-fill,minmax(150px,1fr));gap:8px}.n9c{border:1px dashed color-mix(in srgb,var(--c) 30%,transparent);border-radius:12px;padding:8px;font-size:11px;color:var(--c)}.n9c b{display:block;font-size:12px}.n9c em{display:block;font-style:normal;opacity:.7;font-size:10px;margin-top:4px;word-break:break-word}.n9r{display:flex;flex-direction:column;gap:6px;margin-top:6px}.n9l,.n9d{display:flex;gap:10px;align-items:center}.n9c svg{color:var(--c)}.n9c svg+svg{color:var(--a)}.n9how{background:#f4f1ff;border-radius:12px;padding:12px 14px;font-size:13px;line-height:1.5}</style>
<h2 style="margin-top:34px">İkon kitabxanası · F69</h2>
<figure class="shot" id="f69" style="max-width:none"><figcaption style="margin:0 0 12px"><span class="no">F69</span><span class="nm">Bütün ikonlar (${names.length})</span><span class="why">Solar Broken (passiv) və Bold əkizi (aktiv), CC BY 4.0, 480 Design. Mənbə: packages/shared/icons/svg; bu blok icons.manifest.json-dan generasiya olunur.</span></figcaption>
<svg width="0" height="0" style="position:absolute" aria-hidden="true">${names.flatMap((n) => [sym(n, n, false, 'ic-'), sym(`${n}-f`, n, true, 'ic-')]).join('')}</svg>
<div class="n9how"><b>Necə dəyişmək olar:</b> fayl adını saxla, SVG-ni dəyiş (viewBox 24, currentColor), sonra <code>npm run icons</code> və commit. Yeni ikon: eyni qovluğa <code>ad.svg</code> (+ <code>ad-bold.svg</code>) at, eyni əmr. Bold yoxdursa aktivdə passiv glif aktiv rəngdə çəkilir.</div>
<h4>Nav beşliyi</h4><div class="n9"><div class="lt"><div class="n9g">${manifest.nav.map((n) => cell({ ...manifest.icons.find((i) => i.name === n.name), name: n.name }).replace(`<b>${n.name}</b>`, `<b>${n.label} · ${n.name}</b>`)).join('')}</div></div></div>
${CATS.filter((c) => c !== 'nav').map((c) => { const L = manifest.icons.filter((i) => i.category === c); return `<h4>${LAB[c] ?? c} · ${L.length}</h4><div class="n9"><div class="lt"><div class="n9g">${L.map(cell).join('')}</div></div><div class="dk"><div class="n9g">${L.map(cell).join('')}</div></div></div>`; }).join('')}
</figure>
<!-- ICONS-CATALOG:END -->`;
  if (h.includes('<!-- ICONS-CATALOG:START')) h = h.replace(/<!-- ICONS-CATALOG:START.*?<!-- ICONS-CATALOG:END -->/s, () => block);
  else { const at = h.indexOf('id="f68"'); const end = at < 0 ? -1 : h.indexOf('</figure>', at); if (end < 0) fail('F68 not found in the artifact'); const pos = end + '</figure>'.length; h = h.slice(0, pos) + '\n' + block + h.slice(pos); }
  fs.writeFileSync(ARTIFACT, h);
  console.log('icons: artifact F69 + i-* sprite updated');
}
console.log(`icons: ${names.length} icons (${names.filter((n) => !icons[n].b).length} without bold) -> mobile iconData.ts, web sprite + icons.generated.ts, dist/icons-all.svg, manifest`);
