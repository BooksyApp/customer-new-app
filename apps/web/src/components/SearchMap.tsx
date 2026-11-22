"use client";

import "leaflet/dist/leaflet.css";
import L from "leaflet";
import { useEffect, useRef } from "react";

import { salonPath, type PublicSalon } from "@/lib/api";

/** OSM map with one price pin per salon; a pin opens the salon. Leaflet touches `window`, so this loads client-only. */
export default function SearchMap({ salons, currency }: { salons: PublicSalon[]; currency: (s: PublicSalon) => string }) {
  const el = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!el.current) return;
    const map = L.map(el.current, { scrollWheelZoom: false }).setView([40.4093, 49.8671], 11);
    L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", { attribution: "© OpenStreetMap", maxZoom: 19 }).addTo(map);
    const pts: L.LatLngTuple[] = [];
    salons.forEach((s) => {
      if (s.latitude == null || s.longitude == null) return;
      pts.push([s.latitude, s.longitude]);
      const icon = L.divIcon({ className: "", html: `<span style="display:inline-block;transform:translate(-50%,-50%);background:#fff;color:#1d1730;font:800 13px Plus Jakarta Sans,sans-serif;padding:6px 10px;border-radius:999px;box-shadow:0 4px 12px rgba(29,23,48,.3);white-space:nowrap">${currency(s)}</span>` });
      const name = s.name.replace(/[<>&"]/g, "");
      L.marker([s.latitude, s.longitude], { icon, title: name }).addTo(map).bindPopup(`<a href="${salonPath(s)}" style="font-weight:800">${name}</a>`);
    });
    if (pts.length) map.fitBounds(pts, { padding: [40, 40], maxZoom: 14 });
    return () => { map.remove(); };
  }, [salons, currency]);
  return <div ref={el} className="h-full min-h-[360px] w-full rounded-card" role="region" aria-label="map" />;
}
