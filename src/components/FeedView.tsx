"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";

import { api, type Look, type StoryRing } from "@/lib/api";
import { realCover } from "@/lib/format";
import { useSession } from "@/lib/session";
import { lookBookUrl } from "@/lib/spec/live";
import { openStory } from "./StoryViewer";

const Ic = ({ n, fill }: { n: string; fill?: boolean }) => <svg className={`ic${fill ? " icf" : ""}`} aria-hidden="true"><use href={`#i-${n}`} /></svg>;
const ago = (iso: string | null) => { if (!iso) return ""; const h = Math.floor((Date.now() - new Date(iso).getTime()) / 36e5); return h < 1 ? "indi" : h < 24 ? `${h} saat əvvəl` : h < 48 ? "dünən" : `${Math.floor(h / 24)} gün əvvəl`; };

function Post({ l, fav, onFav }: { l: Look; fav: boolean; onFav: (id: string, on: boolean) => void }) {
  const router = useRouter(); const { token } = useSession();
  const [liked, setLiked] = useState(false); const [saved, setSaved] = useState(!!l.savedByMe); const [n, setN] = useState(l.likeCount);
  const [menu, setMenu] = useState(false); const [rep, setRep] = useState<"" | "ok" | "err">("");
  const need = () => { if (token) return false; router.push("/signin?next=%2Ffeed"); return true; };
  const logo = realCover(l.salonLogoUrl) ?? l.photoUrl;
  const href = `/salon/${l.salonSlug || l.salonId}`;
  const tags = [l.serviceName, l.staffName ? `Usta: ${l.staffName}` : null].filter(Boolean) as string[];
  return (
    <article className="card" style={{ overflow: "hidden", marginBottom: 24 }}>
      <div className="row sp" style={{ padding: "14px 16px" }}>
        <Link href={href} className="row gap12"><span className="ring"><img src={logo} alt="" style={{ width: 42, height: 42 }} /></span><span><b style={{ fontSize: 15 }}>{l.salonName}</b><div className="xs t-m b7">{[l.salonCity, ago(l.createdAt)].filter(Boolean).join(" · ")}</div></span></Link>
        <span className="row gap8" style={{ position: "relative" }}>
          <button type="button" className={fav ? "btn btn-ol s" : "btn btn-soft s"} aria-pressed={fav} onClick={() => { if (need()) return; onFav(l.salonId, fav); const p = fav ? api.removeFavorite(token!, l.salonId) : api.addFavorite(token!, l.salonId); void Promise.resolve(p).catch(() => onFav(l.salonId, !fav)); }}>{fav ? "İzlənir" : "İzlə"}</button>
          <button type="button" className="circ" aria-label="Daha çox" aria-expanded={menu} style={{ width: 38, height: 38, boxShadow: "none" }} onClick={() => setMenu((v) => !v)}><Ic n="dots" /></button>
          {menu && <div role="menu" className="card" style={{ position: "absolute", right: 0, top: 44, zIndex: 5, padding: 6, minWidth: 190 }}>
            <button type="button" role="menuitem" className="row gap8" style={{ padding: "10px 12px", width: "100%", fontWeight: 700, fontSize: 14 }} disabled={rep === "ok"} onClick={() => { if (need()) return; api.reportLook(token!, l.id).then(() => setRep("ok")).catch(() => setRep("err")); }}>{rep === "ok" ? "Şikayət göndərildi" : rep === "err" ? "Alınmadı, yenidən cəhd et" : "Şikayət et"}</button>
          </div>}
        </span>
      </div>
      <img src={l.photoUrl} alt={l.title ?? l.salonName} loading="lazy" style={{ width: "100%", aspectRatio: "4 / 5", objectFit: "cover", background: "#2a2538" }} />
      <div style={{ padding: "12px 16px 16px" }}>
        <div className="row sp">
          <span className="row gap16">
            <button type="button" aria-pressed={liked} aria-label="Bəyən" style={{ color: liked ? "#e83e63" : undefined }} onClick={() => { if (need()) return; const was = liked; setLiked(!was); setN((v) => v + (was ? -1 : 1)); void api.likeLook(token!, l.id, was).catch(() => { setLiked(was); setN((v) => v + (was ? 1 : -1)); }); }}><Ic n="heart" fill={liked} /></button>
            <button type="button" aria-label="Paylaş" onClick={() => { const u = `${location.origin}/looks/${l.id}`; if (navigator.share) void navigator.share({ url: u, title: l.salonName }).catch(() => undefined); else void navigator.clipboard?.writeText(u); }}><Ic n="share" /></button>
          </span>
          <button type="button" aria-pressed={saved} aria-label="Saxla" onClick={() => { if (need()) return; const was = saved; setSaved(!was); void api.saveLook(token!, l.id, was).catch(() => setSaved(was)); }}><Ic n="bookmark" fill={saved} /></button>
        </div>
        {n > 0 && <div className="sm b7" style={{ marginTop: 8 }}>{n} bəyənmə</div>}
        {l.title && <div style={{ marginTop: 4, fontSize: 14.5, lineHeight: 1.45 }}><b>{l.salonName}</b> {l.title}</div>}
        {tags.length > 0 && <div className="row gap8" style={{ flexWrap: "wrap", marginTop: 10 }}>{tags.map((t) => <Link key={t} href={lookBookUrl(l)} className="mchip" style={{ height: 30, padding: "0 12px", fontSize: 13 }}>{t}</Link>)}</div>}
        <div className="row gap12" style={{ marginTop: 14 }}>
          <Link href={lookBookUrl(l)} className="btn btn-v" style={{ flex: 1, height: 48 }}>Rezerv et</Link>
          <Link href={href} className="btn btn-ol" style={{ height: 48 }}>Salona bax</Link>
        </div>
      </div>
    </article>
  );
}

/** W28: Instagram-like Looks feed: story rings on top, posts below. Salons post; booqi approves. */
export function FeedView() {
  const { token } = useSession();
  const [rings, setRings] = useState<StoryRing[]>([]);
  const [items, setItems] = useState<Look[] | null>(null);
  const [cursor, setCursor] = useState<string | null>(null);
  useEffect(() => { api.looks({ limit: 12 }).then((p) => { setItems(p.items); setCursor(p.nextCursor == null ? null : String(p.nextCursor)); }); }, []);
  useEffect(() => { api.storiesV2(token).then((r) => (r.length ? r : api.stories(token))).then(setRings).catch(() => undefined); }, [token]);
  useEffect(() => { const h = (e: Event) => setRings((r) => r.map((x) => (x.salonId === (e as CustomEvent<string>).detail ? { ...x, seenByMe: true } : x))); window.addEventListener("booqi:story-seen", h); return () => window.removeEventListener("booqi:story-seen", h); }, []);
  const [favs, setFavs] = useState<Set<string>>(new Set());
  useEffect(() => { if (token) api.savedSalons(token).then((ids) => setFavs(new Set(ids.map(String)))).catch(() => undefined); }, [token]);
  const toggleFav = (id: string, was: boolean) => setFavs((f) => { const n = new Set(f); if (was) n.delete(id); else n.add(id); return n; });
  const more = () => api.looks({ limit: 12, cursor }).then((p) => { setItems((a) => [...(a ?? []), ...p.items]); setCursor(p.nextCursor == null ? null : String(p.nextCursor)); });
  return (
    <div className="ct" style={{ paddingTop: 28, paddingBottom: 80, maxWidth: 680, margin: "0 auto", minHeight: "100dvh" }}>
      <div className="row sp" style={{ marginBottom: 18 }}>
        <h1 className="h1" style={{ fontSize: 34 }}>Görünüşlər</h1>
        <span className="row gap8"><span className="chip on">Lent</span><Link href="/looks" className="chip">Şəbəkə</Link></span>
      </div>
      {rings.length > 0 && <div className="card" style={{ padding: "16px 18px", marginBottom: 24, overflowX: "auto" }}><div className="stories" style={{ gap: 14 }}>
        {rings.map((r, i) => <button key={r.salonId} type="button" className="story" onClick={() => openStory({ rings, index: i })}><div className={`ring${r.seenByMe ? " seen" : ""}`}>{realCover(r.coverUrl) ? <img src={realCover(r.coverUrl)!} alt="" /> : <span>{r.name.charAt(0)}</span>}</div><span className="n ell">{r.name}</span></button>)}
      </div></div>}
      {items === null ? <div className="card" style={{ height: 420, opacity: .6 }} /> : items.length === 0
        ? <div className="card" style={{ padding: 40, textAlign: "center" }}><b style={{ fontSize: 20 }}>Hələ görünüş yoxdur</b><div className="t-m" style={{ margin: "8px 0 18px" }}>Salonlar real işlərini yüklədikcə burada görünəcək.</div><Link href="/search" className="btn btn-v">Salonları kəşf et</Link></div>
        : items.map((l) => <Post key={l.id} l={l} fav={favs.has(l.salonId)} onFav={toggleFav} />)}
      {cursor && <div style={{ textAlign: "center" }}><button type="button" className="btn btn-ol" onClick={() => void more()}>Daha çox</button></div>}
    </div>
  );
}
