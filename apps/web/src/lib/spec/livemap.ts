/**
 * Real map for the spec frames (W04 search, W05 salon). MapLibre GL + OpenFreeMap "positron", recoloured to the artifact's map palette
 * (light and dark). The spec's own rating pin is the HTML marker; the spec's mini card is filled with the selected salon.
 * maplibre is loaded lazily (dynamic import) so it never touches first paint.
 */
import { getUserPos, requestPos } from "../user-location";
import type { Map as MLMap, Marker, LngLatBounds } from "maplibre-gl";

export type GeoSalon = { id: string; lat: number; lng: number; label: string; cover?: string | null };
export type MapCtl = {
  setPoints: (p: GeoSalon[], fit?: boolean) => void;
  select: (id: string | null, fly?: boolean) => void;
  hover: (id: string | null) => void;
  resize: () => void;
  getBounds: () => LngLatBounds | null;
  px: (id: string) => { x: number; y: number } | null;
  destroy: () => void;
  /** Blue "you are here" dot; null removes it. */
  setMe: (p: { lat: number; lng: number } | null) => void;
  flyTo: (lat: number, lng: number, zoom?: number) => void;
};
type Opts = {
  points: GeoSalon[];
  dark?: boolean;
  /** pin photo (W05) instead of rating pin */
  photoPin?: boolean;
  zoomButtons?: boolean;
  scrollHint?: boolean;
  onSelect?: (id: string | null) => void;
  onMoved?: () => void;
  onMove?: () => void;
  onLocate?: (pos: { lat: number; lng: number }) => void;
};

const STYLE = "https://tiles.openfreemap.org/styles/positron";
const PAL = {
  light: { land: "#efe8df", water: "#cfe3ec", park: "#dcead9", road: "#ffffff", roadMinor: "#fbf8f3", casing: "#e3d9cc", label: "#6b6385", halo: "#efe8df", build: "#e7dfd4" },
  dark: { land: "#221d30", water: "#1b2a36", park: "#26302b", road: "#3a3250", roadMinor: "#2f2842", casing: "#1b1726", label: "#a79fc0", halo: "#221d30", build: "#2a243a" },
};
type Json = Record<string, unknown>;
function tune(map: MLMap, dark: boolean) {
  const c = dark ? PAL.dark : PAL.light;
  const set = (id: string, k: string, v: unknown) => { try { map.setPaintProperty(id, k, v); } catch { /* layer kind differs */ } };
  for (const l of map.getStyle().layers as { id: string; type: string }[]) {
    const id = l.id;
    if (l.type === "background") set(id, "background-color", c.land);
    else if (l.type === "fill") {
      const k = /water/.test(id) ? c.water : /park|wood|grass|landcover/.test(id) && !/ice|glacier/.test(id) ? c.park : /building/.test(id) ? c.build : c.land;
      set(id, "fill-color", k); set(id, "fill-opacity", 1); set(id, "fill-outline-color", k);
    } else if (l.type === "line") {
      if (/boundary/.test(id)) { map.setLayoutProperty(id, "visibility", "none"); continue; }
      if (/waterway/.test(id)) set(id, "line-color", c.water);
      else if (/casing/.test(id)) set(id, "line-color", c.casing);
      else if (/railway|aeroway/.test(id)) set(id, "line-color", c.casing);
      else if (/minor|path|service/.test(id)) set(id, "line-color", c.roadMinor);
      else set(id, "line-color", c.road);
    } else if (l.type === "symbol") {
      if (/shield|airport/.test(id)) { map.setLayoutProperty(id, "visibility", "none"); continue; }
      set(id, "text-color", c.label); set(id, "text-halo-color", c.halo); set(id, "text-halo-width", 1.4);
    }
  }
  try { map.setLayoutProperty("ne2_shaded", "visibility", "none"); } catch { /* none */ }
}

function pinEl(label: string, photo?: string | null): HTMLElement {
  const el = document.createElement("span");
  el.className = photo ? "pin ph" : "pin";
  el.style.cssText = "position:relative;left:auto;top:auto;cursor:pointer;display:inline-flex;transition:transform .15s,background .15s";
  el.innerHTML = photo ? `<img src="${photo}" alt="" style="width:40px;height:40px;border-radius:50%;object-fit:cover">` : `<span style="max-width:84px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;line-height:1.2">${label.replace(/[<>&"]/g, "")}</span>`;
  return el;
}

export async function mountMap(host: HTMLElement, o: Opts): Promise<MapCtl> {
  const ml = (await import("maplibre-gl")).default;
  await import("maplibre-gl/dist/maplibre-gl.css");
  host.querySelectorAll(":scope > .pin, :scope > .park, :scope > .me-dot, :scope > [data-mapcv]").forEach((e) => e.remove());
  const cv = document.createElement("div");
  cv.setAttribute("data-mapcv", ""); cv.style.cssText = "position:absolute;inset:0;z-index:0";
  host.prepend(cv);
  const pts0 = o.points;
  const map = new ml.Map({
    container: cv, style: STYLE, center: pts0[0] ? [pts0[0].lng, pts0[0].lat] : [49.8671, 40.4093], zoom: 12, attributionControl: false,
    cooperativeGestures: !!o.scrollHint, minZoom: 3, maxZoom: 18, dragRotate: false, pitchWithRotate: false, fadeDuration: 150,
  });
  map.touchZoomRotate.disableRotation();
  map.addControl(new ml.AttributionControl({ compact: true }), "bottom-left");
  // MapLibre opens the compact credit once when it first fills; start it closed (the (i) button still opens it).
  const shutCredit = () => {
    const el = host.querySelector(".maplibregl-ctrl-attrib");
    if (!el?.classList.contains("maplibregl-compact")) return;
    el.classList.remove("maplibregl-compact-show"); el.removeAttribute("open");
    map.off("styledata", shutCredit); map.off("resize", shutCredit); map.off("idle", shutCredit);
  };
  map.on("styledata", shutCredit); map.on("resize", shutCredit); map.on("idle", shutCredit);
  let pts = pts0; let sel: string | null = null; let hov: string | null = null; let moved = false; let programmatic = true; let me: Marker | null = null;
  const markers: { m: Marker; el: HTMLElement; ids: string[] }[] = [];
  const paint = () => {
    markers.forEach((k) => { const on = k.ids.length === 1 && k.ids[0] === sel; const h = k.ids.length === 1 && k.ids[0] === hov; k.el.classList.toggle("on", on || h); (k.el.parentElement as HTMLElement).style.zIndex = on || h ? "5" : ""; });
  };
  const render = () => {
    markers.splice(0).forEach((k) => k.m.remove());
    // greedy clustering in screen space (44px)
    const placed: { x: number; y: number; items: GeoSalon[] }[] = [];
    for (const p of pts) {
      const s = map.project([p.lng, p.lat]);
      const near = o.photoPin ? undefined : placed.find((q) => Math.hypot(q.x - s.x, q.y - s.y) < 44 && map.getZoom() < 16);
      if (near) { near.items.push(p); near.x = (near.x * (near.items.length - 1) + s.x) / near.items.length; near.y = (near.y * (near.items.length - 1) + s.y) / near.items.length; } else placed.push({ x: s.x, y: s.y, items: [p] });
    }
    for (const g of placed) {
      let el: HTMLElement; let lngLat: [number, number];
      if (g.items.length === 1) {
        const p = g.items[0]; el = pinEl(p.label, o.photoPin ? p.cover : null); lngLat = [p.lng, p.lat];
        el.setAttribute("role", "button"); el.setAttribute("tabindex", "0");
        const pick = (e: Event) => { e.stopPropagation(); api.select(p.id, false); o.onSelect?.(p.id); };
        el.addEventListener("click", pick); el.addEventListener("keydown", (e) => { if ((e as KeyboardEvent).key === "Enter") pick(e); });
      } else {
        el = document.createElement("span"); el.className = "pin"; el.setAttribute("role", "button"); el.setAttribute("aria-label", `${g.items.length}`);
        el.style.cssText = "position:relative;left:auto;top:auto;cursor:pointer;display:inline-flex;justify-content:center;min-width:36px;height:36px;padding:0;align-items:center;background:#6f52ed;color:#fff;font-size:14px;box-shadow:0 0 0 4px rgba(111,82,237,.25),0 6px 14px -6px rgba(29,23,48,.45)";
        el.textContent = String(g.items.length);
        const lng = g.items.reduce((a, b) => a + b.lng, 0) / g.items.length, lat = g.items.reduce((a, b) => a + b.lat, 0) / g.items.length; lngLat = [lng, lat];
        el.addEventListener("click", (e) => { e.stopPropagation(); programmatic = true; map.easeTo({ center: lngLat, zoom: Math.min(map.getZoom() + 2, 17), duration: 400 }); });
      }
      // outer node is MapLibre's (it owns transform); the spec pin lives inside with no outer transform/transition
      const wrap = document.createElement("div"); wrap.style.cssText = "line-height:0;cursor:pointer"; wrap.appendChild(el);
      const m = new ml.Marker({ element: wrap, anchor: "bottom" }).setLngLat(lngLat).addTo(map);
      markers.push({ m, el, ids: g.items.map((i) => i.id) });
    }
    paint();
  };
  const fit = (list: GeoSalon[]) => {
    if (!list.length) return;
    programmatic = true;
    if (list.length === 1) { map.jumpTo({ center: [list[0].lng, list[0].lat], zoom: o.photoPin ? 15 : 14 }); return; }
    const b = new ml.LngLatBounds(); list.forEach((p) => b.extend([p.lng, p.lat]));
    map.fitBounds(b, { padding: { top: 90, bottom: 50, left: 60, right: 60 }, maxZoom: 15, duration: 0 });
  };
  const api: MapCtl = {
    setPoints: (p, f = true) => { pts = p; if (f) fit(p); render(); },
    select: (id, fly = true) => { sel = id; paint(); const p = pts.find((x) => x.id === id); if (p && fly) { programmatic = true; map.easeTo({ center: [p.lng, p.lat], duration: 350 }); } },
    hover: (id) => { hov = id; paint(); },
    resize: () => map.resize(),
    getBounds: () => map.getBounds(),
    px: (id) => { const p = pts.find((x) => x.id === id); if (!p) return null; const q = map.project([p.lng, p.lat]); return { x: q.x, y: q.y }; },
    destroy: () => { map.remove(); cv.remove(); },
    setMe: (p) => {
      me?.remove(); me = null; if (!p) return;
      const d = document.createElement("div"); const dot = document.createElement("span"); dot.className = "me-dot"; dot.setAttribute("aria-label", "Sizin yeriniz"); dot.style.cssText = "position:relative;left:auto;top:auto;display:block"; d.appendChild(dot);
      me = new ml.Marker({ element: d }).setLngLat([p.lng, p.lat]).addTo(map);
    },
    flyTo: (lat, lng, zoom = 13) => { programmatic = true; map.flyTo({ center: [lng, lat], zoom, duration: 600 }); },
  };
  map.on("styledata", () => { /* tune once per style load */ });
  map.once("load", () => { tune(map, !!o.dark); host.setAttribute("data-map-ready", "1"); });
  map.on("movestart", (e) => { if ((e as { originalEvent?: unknown }).originalEvent) programmatic = false; });
  map.on("moveend", () => { render(); if (!programmatic && !moved) { moved = true; o.onMoved?.(); } programmatic = false; });
  map.on("zoomend", render);
  map.on("move", () => o.onMove?.());
  fit(pts); render(); programmatic = true;
  // zoom + locate buttons are the spec's own round buttons
  if (o.zoomButtons) {
    const circ = host.querySelectorAll<HTMLElement>(":scope > div > .circ");
    const lab = ["Yaxınlaşdır", "Uzaqlaşdır", "Məkanım"];
    circ.forEach((c, i) => { c.setAttribute("role", "button"); c.setAttribute("tabindex", "0"); c.setAttribute("aria-label", lab[i] ?? ""); c.style.cursor = "pointer";
      const run = () => {
        if (i === 0) map.zoomIn(); else if (i === 1) map.zoomOut();
        else if (i === 2) void (getUserPos() ? Promise.resolve(getUserPos()) : requestPos()).then((pos) => { if (!pos) return; api.setMe(pos); api.flyTo(pos.lat, pos.lng, 14); o.onLocate?.(pos); });
      };
      c.addEventListener("click", (e) => { e.stopPropagation(); run(); }); c.addEventListener("keydown", (e) => { if ((e as KeyboardEvent).key === "Enter") run(); });
    });
  }
  map.on("click", () => { api.select(null, false); o.onSelect?.(null); });
  return api;
}
export const mapReset = (host: HTMLElement) => { host.removeAttribute("data-map-ready"); };
export type { Json };
