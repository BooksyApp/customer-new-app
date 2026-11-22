/**
 * First paint without sample content. The frame HTML is the design; its sample text and stock photos are not data.
 * `skeletonize` runs on the server (and identically on the client): every text node in the content area becomes
 * figure spaces of the same length (so layout does not move), photos become a transparent pixel, and the original is
 * kept only base64-encoded in data-o / data-os. The root is marked data-pending, which CSS paints as shimmer blocks.
 * `restore` (client, before hydration) puts the originals back so the hydrators' selectors still work; the shimmer
 * stays until the page is ready, then the real content fades in.
 */
import { brandFallback, isStock } from "@/lib/brandFallback";
import { USE_MOCKS } from "@/lib/mocks";

const PIXEL = "data:image/gif;base64,R0lGODlhAQABAAAAACwAAAAAAQABAAA=";
const enc = (s: string) => btoa(unescape(encodeURIComponent(s)));
const dec = (s: string) => decodeURIComponent(escape(atob(s)));
const VOID = new Set(["img", "br", "hr", "input", "meta", "link", "source", "wbr", "use", "path", "circle", "rect", "line", "polyline", "polygon", "ellipse"]);
const SKIP = /(^|\s)(hd|mhd|tabs|ft|nav)(\s|$)/;
const ALWAYS = /(^|\s)(me|ring)(\s|$)/;
const RAW = new Set(["svg", "style", "script", "textarea", "select", "option"]);
const cache = new Map<string, string>();

export function skeletonize(html: string): string {
  const hit = cache.get(html); if (hit) return hit;
  const stack: { tag: string; skip: boolean; always: boolean }[] = [];
  let skip = 0, always = 0, raw = 0;
  const out = html.replace(/<!--[\s\S]*?-->|<(\/?)([a-zA-Z][a-zA-Z0-9]*)([^>]*?)(\/?)>|[^<]+/g, (m, close: string | undefined, tag: string | undefined, attrs: string | undefined, self: string | undefined) => {
    if (m.startsWith("<!--")) return m;
    if (tag === undefined) { // text
      if (raw > 0 || !m.trim()) return m;
      if (skip > 0 && always === 0) return m;
      const lead = /^\s*/.exec(m)![0], trail = /\s*$/.exec(m)![0], core = m.slice(lead.length, m.length - trail.length);
      return `${lead}<i data-o="${enc(core)}">${core.replace(/\S/g, " ")}</i>${trail}`;
    }
    const t = tag.toLowerCase();
    if (close) { // closing
      let i = stack.length - 1; while (i >= 0 && stack[i].tag !== t) i--;
      if (i >= 0) { while (stack.length > i) { const e = stack.pop()!; if (e.skip) skip--; if (e.always) always--; if (RAW.has(e.tag)) raw--; } }
      return m;
    }
    let res = m;
    if (t === "img") {
      res = m.replace(/\salt="[^"]+"/, ' alt=""').replace(/\ssrc="(\/img\/[^"]+\.(?:jpe?g|png|webp))"/, (_a, s: string) => ` src="${PIXEL}" data-os="${enc(s)}"`);
    }
    if (!self && !VOID.has(t)) {
      const cls = /\sclass="([^"]*)"/.exec(attrs ?? "")?.[1] ?? "";
      const sk = SKIP.test(cls), al = ALWAYS.test(cls);
      stack.push({ tag: t, skip: sk, always: al }); if (sk) skip++; if (al) always++; if (RAW.has(t)) raw++;
    }
    return res;
  });
  const done = out;
  if (cache.size > 80) cache.clear();
  cache.set(html, done);
  return done;
}

/** Client: original text and photos back in the DOM (still hidden by the shimmer) so hydration can find its anchors. */
export function restore(root: ParentNode) {
  // The header's account block (.me / .ring) keeps its blanks until the session is known: restoring the sample name
  // ("Leyla") first made it flash before the real one. SpecHydrate fills it (or swaps in "Daxil ol").
  const acct = (e: Element) => !!e.closest(".me, .ring");
  root.querySelectorAll<HTMLElement>("i[data-o]").forEach((i) => { if (acct(i)) return; try { i.replaceWith(document.createTextNode(dec(i.dataset.o!))); } catch { /* keep */ } });
  root.querySelectorAll<HTMLImageElement>("img[data-os]").forEach((im) => {
    if (acct(im)) return;
    try {
      if (im.src.startsWith("data:")) {
        const o = dec(im.dataset.os!);
        // Live mode never shows the design-spec stock photos (ImgSrcset used to swap them after they had downloaded: ~9 MB of wasted bytes).
        im.src = !USE_MOCKS && isStock(o) ? brandFallback("", true) : o;
      }
    } catch { /* keep */ }
    im.removeAttribute("data-os");
  });
}
