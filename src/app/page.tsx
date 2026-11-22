import { getLocale, getTranslations } from "next-intl/server";

import { Slots } from "@/components/HomeLive";
import { MobileHead } from "@/components/Spec";
import { api, salonPath, type PublicSalon } from "@/lib/api";
import { sortByTopRated } from "@/lib/api-discovery";
import { realCover } from "@/lib/format";
import { mockLookOfWeek, mockPhoto, mockRecommended, mockStories, mockTrending, USE_MOCKS } from "@/lib/mocks";
import { be, campCard, chip, stars, esc, ic, img, mrail, msec, recCard, salonCard, sec, sponCard, topRow, type Card } from "@/lib/spec/h";

export const dynamic = "force-dynamic"; // the API is reached at request time, never at build time

const COLLAGE = [["p7755209", 210, 270, 0, 30, -7], ["p3997381", 170, 210, 190, 0, 6], ["f03", 220, 290, 300, 150, -3], ["p7781852", 160, 200, 40, 300, 5], ["p7755531", 150, 180, 200, 330, -8]] as const;
const collage = (s: number) => COLLAGE.map(([f, w, h, x, y, r]) => `<img src="/img/${f}.jpg" alt="" style="position:absolute;left:${x * s}px;top:${y * s}px;width:${w * s}px;height:${h * s}px;object-fit:cover;border-radius:${18 * s}px;border:${5 * s}px solid #fff;transform:rotate(${r}deg);box-shadow:0 18px 36px -18px rgba(29,23,48,.55)">`).join("");
const CATPHOTO = ["p7755225", "p7755211", "p7755531", "p7447142", "p8558246", "p7510147", "p7755458", "p7755520"];

export default async function Home() {
  const [t, tc, locale] = [await getTranslations("n.home"), await getTranslations("n.common"), await getLocale()];
  const [salons, cats] = await Promise.all([api.salons().catch(() => [] as PublicSalon[]), api.categories().catch(() => [])]);
  const cur = (s: PublicSalon) => (s.currency === "AZN" || !s.currency ? "₼" : s.currency);
  const card = (s: PublicSalon, i: number, o: Partial<Card> = {}): Card => {
    const cover = realCover(s.coverImageUrl);
    return {
      href: salonPath(s), name: s.name, rating: s.ratingAverage, count: s.reviewCount, meta: [s.category, s.city].filter(Boolean).join(" · "), where: s.city ?? "",
      price: s.minPrice != null ? tc("from", { price: `${new Intl.NumberFormat(locale).format(s.minPrice)} ${cur(s)}` }) : "", chips: [], disc: s.discountPercent,
      // MOCK: needs backend GET /api/public/studios/{id}/photos in the list payload — until then a mosaic needs NEXT_PUBLIC_USE_MOCKS.
      photos: USE_MOCKS ? [cover ?? mockPhoto(i), mockPhoto(i + 3), mockPhoto(i + 6)] : cover ? [cover] : [], ...o,
    };
  };
  const sponsored = salons.filter((s) => s.featured).slice(0, 3);
  const popular = [...salons].sort((a, b) => b.recentBookings - a.recentBookings).slice(0, 4);
  const deals = salons.filter((s) => s.discountPercent).slice(0, 4);
  const top = sortByTopRated(salons.filter((s) => s.ratingAverage)).slice(0, 6);
  const fresh = [...salons].sort((a, b) => (b.createdAt ?? "").localeCompare(a.createdAt ?? "")).slice(0, 4);
  const lotw = mockLookOfWeek(salons);
  const grid = (n: number, items: string[]) => `<div class="rail-d c${n}" style="grid-template-columns:repeat(${n},1fr)">${items.join("")}</div>`;

  const sponsorHead = (m: boolean) => m
    ? `<div class="row sp" style="margin:26px 0 10px;align-items:flex-end"><div><b style="font-size:20px;font-weight:800;letter-spacing:-.012em">${esc(t("sponsoredTitle"))}</b><div class="xs t-m b7">${esc(t("sponsoredShort"))}</div></div></div>`
    : sec(t("sponsoredTitle"), "", "", t("sponsoredNote"));
  const steps = [1, 2, 3].map((n) => `<div class="card" style="grid-column:span 4;padding:14px;display:flex;gap:16px;align-items:center">${img(["p7755209", "p7755235", "p7755183"][n - 1], "", "", "width:84px;height:84px;border-radius:16px;object-fit:cover")}<div><span class="b8 vt" style="font-size:13px">0${n}</span><div class="b8" style="font-size:17px">${esc(t(`how${n}` as "how1"))}</div><div class="sm t-m">${esc(t(`how${n}b` as "how1b"))}</div></div></div>`).join("");
  const biz = `<div class="bsk" style="grid-column:span 12;display:grid;grid-template-columns:1.2fr 1fr;gap:32px;padding:0;overflow:hidden;border-radius:28px"><div style="padding:40px 48px"><span class="xs b8" style="letter-spacing:.1em;opacity:.8">${esc(t("bizKicker"))}</span><div style="font-size:36px;font-weight:800;letter-spacing:-.03em;line-height:1.1;margin:10px 0 12px">${esc(t("bizTitle"))}</div><p style="opacity:.85;max-width:440px">${esc(t("bizBody"))}</p><div class="row gap12" style="margin-top:20px"><a class="btn btn-wh" href="/for-business">${esc(t("bizCta"))}</a></div></div><div style="position:relative">${img("f01", "", "", "position:absolute;inset:0;width:100%;height:100%;object-fit:cover")}</div></div>`;
  const catHtml = (h: number, imgSz: number, n: number) => cats.slice(0, n).map((c, i) => `<a class="cat c${(i % 4) + 1}" href="/search?category=${encodeURIComponent(c.name)}" style="height:${h}px"><img src="/img/${CATPHOTO[i % 8]}.jpg" alt="" style="width:${imgSz}px;height:${imgSz}px">${esc(c.label)}${c.salonCount ? `<span class="xs t-m b7" style="margin-top:-6px">${c.salonCount} ${esc(t("salons"))}</span>` : ""}</a>`).join("");
  const lookHtml = (h: number, mobile: boolean) => lotw ? `<div class="look" style="height:${h}px${mobile ? ";border-radius:24px" : ""}">${img(lotw.photoUrl, lotw.title)}<span class="sticker">${ic("fire")}${esc(t("lookOfWeek"))}</span><div class="in"${mobile ? "" : ' style="left:28px;right:28px;bottom:26px"'}><div class="${mobile ? "tl" : ""}" style="font-size:${mobile ? 22 : 36}px;font-weight:800;letter-spacing:-.03em">${esc(lotw.title)}</div><div class="mt"${mobile ? "" : ' style="font-size:15px;margin:4px 0 16px"'}>${esc(lotw.salonName)}${lotw.rating ? ` · ★ ${lotw.rating.toFixed(1)}` : ""}</div><div class="row gap12" style="${mobile ? "margin-top:10px" : ""}"><a class="btn btn-wh${mobile ? " s" : ""}" href="/salon/${esc(lotw.salonSlug ?? lotw.salonId)}">${esc(t("wantLook"))}</a></div></div><a href="/looks" aria-label="${esc(t("looks"))}" style="position:absolute;inset:0;z-index:1"></a></div>` : "";
  const stories = mockStories(salons); // MOCK: needs backend GET /api/public/stories
  const trending = mockTrending(salons); // MOCK: needs backend GET /api/public/salons/trending?window=week
  const recs = mockRecommended(salons); // MOCK: needs backend GET /api/me/recommendations
  const storiesHtml = (n: number, me: boolean) => `<div class="stories">${me ? `<a class="story" href="/looks"><div class="ring v"><span>${ic("spark")}</span></div><span class="n">${esc(t("forYou"))}</span></a>` : ""}${stories.slice(0, n).map((x) => `<a class="story" href="/salon/${esc(x.salonId)}"><div class="ring${x.seen ? " seen" : ""}"><img src="${esc(x.photoUrl ?? "")}" alt=""></div><span class="n ell">${esc(x.name)}</span></a>`).join("")}</div>`;
  // MOCK: needs backend GET /api/public/offers/today (free slots with a discount today)
  const todayRows = USE_MOCKS ? deals.concat(salons).slice(0, 3).map((s, i) => `<a class="card row gap12" href="${esc(salonPath(s))}" style="padding:12px">${img(mockPhoto(i + 4), "", "", "width:72px;height:72px;border-radius:16px;object-fit:cover")}<div style="flex:1;min-width:0"><b class="ell" style="display:block">${esc(s.name)}</b><div class="sm t-m b7">${esc(s.category ?? "")} · ${esc(t("todayLow"))}</div></div><div class="row gap8">${[["14:30", "−20%"], ["16:45", "−15%"]].map(([a, d]) => `<span class="slot" style="flex-direction:column;height:50px;min-width:74px;line-height:1.1">${a}<small style="font-size:11px;color:var(--gink);font-weight:800">${d}</small></span>`).join("")}</div></a>`) : [];
  // MOCK: needs backend GET /api/public/reviews/featured (real customer quotes with salon)
  const quotes = USE_MOCKS ? [["Səbinə", "Görünüşü seçdim, usta artıq seçili idi. 3 toxunuşda yazıldım."], ["Günel", "Boş vaxtlar real idi, gələndə gözləmədim. Ödənişi salonda etdim."], ["Aytən", "Rəylərdəki fotolar nəticə ilə eyni idi. Yenə buradan yazılacam."]] : [];
  const quoteHtml = quotes.map(([n, q], i) => `<div class="card" style="padding:22px">${stars(5, 16)}<div style="font-size:18px;font-weight:600;line-height:1.4;margin:12px 0">«${esc(q)}»</div><div class="sm t-m b7">${esc(n)} · <span style="color:var(--ink)">${esc(salons[i]?.name ?? "")}</span></div></div>`).join("");
  const trendHtml = trending.map((x, i) => `<a class="row gap12" href="${esc(salonPath(x.salon))}" style="padding:10px 0;${i ? "border-top:1px solid var(--line)" : ""}"><span class="rk" style="font-size:22px;width:22px">${i + 1}</span>${img(mockPhoto(i + 1), "", "", "width:52px;height:52px;border-radius:14px;object-fit:cover")}<div style="flex:1;min-width:0"><b class="ell" style="display:block">${esc(x.salon.name)}</b><span class="proof" style="height:22px;font-size:11.5px;margin-top:3px"><i></i>${esc(t("weekBookings", { n: x.weekBookings || 40 + i * 9 }))}</span></div></a>`).join("");

  const desktop = `
<div style="position:absolute;inset:0 0 auto 0;height:720px;background:var(--mesh);opacity:.95;-webkit-mask-image:linear-gradient(#000 60%,transparent);mask-image:linear-gradient(#000 60%,transparent)"></div>
<div class="ct" style="padding-top:52px">
 <div class="g12" style="align-items:center">
  <div style="grid-column:span 7"><div data-slot="hello"></div>
   <div class="d1" style="margin:6px 0 24px">${esc(t("title"))}</div>
   <a class="srch" href="/search">${ic("search")}${esc(t("searchPh"))}<span class="seg" style="margin-left:auto">${ic("pin")}<span><small>${esc(t("where"))}</small>${esc(t("nearby"))}</span></span><span class="seg">${ic("clock")}<span><small>${esc(t("when"))}</small>${esc(t("today"))}</span></span><span class="go">${ic("search")}</span></a>
   <div class="chips" style="margin-top:14px">${chip(t("fToday"), "/search?date=today", "clock")}${chip("4,5+", "/search?sort=rating", "star")}${chip(t("fNear"), "/search", "pin")}${chip(t("fOpen"), "/search?open=1")}</div>
   <a class="row gap12" href="/gift" style="margin-top:18px;padding:10px 14px;border-radius:16px;background:var(--surface);box-shadow:var(--sh);max-width:640px"><span class="wo" style="background:var(--vsoft);color:var(--vtext)">booqi</span><span class="sm b7" style="flex:1">${esc(t("giftBanner"))}</span><span class="vt">${ic("chev")}</span></a>
  </div>
  <div style="grid-column:span 5;position:relative;height:440px">${collage(0.84)}</div>
 </div>
 ${stories.length ? `<div class="card" style="margin-top:24px;padding:20px 24px;display:flex;align-items:center;gap:8px">${storiesHtml(11, true)}</div>` : ""}
 <div data-slot="live"></div>
 ${sponsored.length ? sponsorHead(false) + grid(3, sponsored.map((s, i) => sponCard(card(s, i, { sponsored: tc("sponsored") })))) : ""}
 ${popular.length ? sec(t("popular"), tc("seeAll"), "/search", t("popularSub")) + grid(4, popular.map((s, i) => salonCard(card(s, i)))) : ""}
 ${deals.length ? sec(t("deals"), tc("seeAll"), "/search?deals=1", t("dealsSub")) + grid(4, deals.map((s, i) => campCard(card(s, i)))) : ""}
 ${todayRows.length ? sec(t("todayTitle"), tc("seeAll"), "/search?deals=1", t("todaySub")) + `<div style="display:grid;grid-template-columns:repeat(3,1fr);gap:16px">${todayRows.join("")}</div>` : ""}
 ${lotw ? sec(t("lookOfWeek"), t("looks"), "/looks", t("looksSub")) + `<div class="g12"><div style="grid-column:span 8">${lookHtml(440, false)}</div><div class="card" style="grid-column:span 4;padding:18px 20px"><div class="row sp"><b style="font-size:20px">${esc(t("trending"))}</b>${be()}</div><div style="margin-top:6px">${trendHtml}</div></div></div>` : ""}
 ${recs.length ? sec(t("recommended"), tc("seeAll"), "/search", t("recommendedSub")) + grid(3, recs.map((r) => recCard(card(r.salon, 0, { photos: [r.photoUrl] }), r.reason))) : ""}
 ${top.length ? sec(t("top"), tc("seeAll"), "/search?sort=rating", t("topSub")) + `<div style="display:grid;grid-template-columns:1fr 1fr;gap:14px">${top.map((s, i) => topRow(i + 1, card(s, i, { count: s.reviewCount, where: s.city ?? "" }) as Card)).join("")}</div>` : ""}
 ${fresh.length ? sec(t("fresh"), tc("seeAll"), "/search", t("freshSub")) + grid(4, fresh.map((s, i) => salonCard(card(s, i + 1, { proof: t("freshBadge") })))) : ""}
 ${cats.length ? sec(t("cats"), t("allServices"), "/search") + `<div style="display:grid;grid-template-columns:repeat(8,1fr);gap:14px">${catHtml(150, 72, 8)}</div>` : ""}
 ${quotes.length ? sec(t("quotes")) + `<div class="rail-d c3" style="grid-template-columns:repeat(3,1fr)">${quoteHtml}</div>` : ""}
 ${sec(t("how"))}<div class="g12">${steps}</div>
 <div class="g12" style="margin:48px 0 64px">${biz}</div>
</div>`;

  const mobile = `
<div class="mb"><div class="hello" style="margin-top:4px"><span data-slot="hello-m"></span><b>${esc(t("title"))}</b></div>
<a class="srch" href="/search" style="margin-top:14px">${ic("search")}${esc(t("searchPh"))}<span class="go">${ic("sliders")}</span></a>
<div data-slot="live-m"></div>
${sponsored.length ? sponsorHead(true) + mrail(sponsored.map((s, i) => sponCard(card(s, i, { sponsored: tc("sponsored") }), 170)), 300) : ""}
${popular.length ? msec(t("popular"), "", tc("seeAll")) + mrail(popular.map((s, i) => salonCard(card(s, i))), 280) : ""}
${deals.length ? msec(t("deals"), "", tc("seeAll"), "/search?deals=1") + mrail(deals.map((s, i) => campCard(card(s, i), 150)), 220) : ""}
${stories.length ? `<div style="margin-top:16px;overflow:hidden">${storiesHtml(4, true)}</div>` : ""}
${todayRows.length ? msec(t("todayTitle")) + todayRows[0].replace("width:72px;height:72px", "width:52px;height:52px") : ""}
${lotw ? msec(t("lookOfWeek"), "", t("looks"), "/looks") + lookHtml(230, true) : ""}
${recs.length ? msec(t("recommended")) + mrail(recs.slice(0, 2).map((r) => recCard(card(r.salon, 0, { photos: [r.photoUrl] }), r.reason, 260)), 250) : ""}
${top.length ? msec(t("top")) + top.slice(0, 3).map((s, i) => topRow(i + 1, card(s, i)).replace("padding:12px 16px 12px 12px", "padding:10px").replace("width:64px;height:64px", "width:48px;height:48px") + '<div style="height:8px"></div>').join("") : ""}
${fresh.length ? msec(t("fresh")) + mrail(fresh.slice(0, 2).map((s, i) => salonCard(card(s, i + 1, { proof: t("freshBadge") }))), 280) : ""}
${cats.length ? msec(t("cats")) + `<div style="display:grid;grid-template-columns:repeat(4,1fr);gap:8px">${catHtml(92, 46, 8).replace(/class="cat /g, 'class="cat ')}</div>` : ""}
<div class="card" style="margin-top:20px;padding:16px;background:var(--mesh),var(--surface)"><b>${esc(t("bizTitleShort"))}</b><div class="xs t-m b7">${esc(t("bizBody"))}</div><a class="btn btn-ink s" href="/for-business" style="margin-top:10px">${esc(t("bizCta"))}</a></div></div>`;

  return (
    <>
      <div className="dsk"><div className="site">
        <div dangerouslySetInnerHTML={{ __html: desktop }} />
      </div></div>
      <div className="mob"><div className="mweb"><div className="mb" style={{ paddingBottom: 0 }}>
        <MobileHead />
        <div dangerouslySetInnerHTML={{ __html: mobile.replace('<div class="mb">', "<div>") }} />
        <Slots />
      </div></div></div>
    </>
  );
}
