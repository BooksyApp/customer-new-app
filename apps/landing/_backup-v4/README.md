# İlk 20 salon: dəvət səhifəsi v4 «Bu kartda sizin adınız hələ yoxdur» (statik)

Static page for https://getbooqi.tech/ilk-20/. No build step, no dependencies, no framework. Azerbaijani only, `noindex, nofollow`. Previous versions: `../_backup-v3/` (v3, commit e0380c8), `../_backup-v2/`.

## Why v4 (diagnosis of v3)
The emails dazzle because every band is ONE scene: a full-width photograph or the holographic pass, huge type, a saturated colour block, one line, one button. v3 was a product page: the pass and photos were small cards inside UI, phone mockups with unreadable text, demo pickers, video controls, FAQ, 31 buttons/links. v4 is the interactive sibling of the two emails: same pass, same photos, same lines, same palette.

## Scenes (each fills the viewport, one idea)
1. **Stage** (ink): spotlight, the Qurucu Salon pass with 19 faint passes fanned behind it, «Bu kartda sizin adınız hələ yoxdur.» The visitor types the salon name straight onto the pass (micro-bounce per key); pointer/device tilt. `Kartımı al` carries the name into the final form.
2. **20** (pinned, violet): full-bleed salon photo, giant outlined «20» fills with cream as you scroll; «20 salon. Bir komanda.» + Quraşdırırıq / Göstəririk / Dinləyirik light up one by one. `Kartımı al`.
3. **Mosaic drift** (pinned, cream): Saç, Dırnaq, Kirpik, Barber, Makiyaj, Spa drift horizontally; the centred category name fills violet, the photo settles.
4. **Bir gün booqi ilə** (pinned): full-bleed photo + sky colour 08:00 → 12:40 → 18:00 → 23:00 (stars, moon), one line each, the email's notification cards, a clock progress bar.
5. **Product** (crimson): the real app screen (Usta və vaxt) + a large salon panel; the booking drops in; tapping 11:15 / 13:30 / 15:15 drops it there with confetti (the only demo controls).
6. **Ending** (ink): «Kart hazırdır. Ad sizdən.» The pass, large, with the 3-step form inside it; the name engraves live; after 202 the pass shows the name, «göndərildi», today's date, confetti: «Kart sizindir.»

Controls on the page: `Kartımı al` ×3 (stage, 20 scene, final submit), the form's `Davam et` / `Geri`, 3 time chips in the product scene, footer links Şərtlər · Məxfilik · support@getbooqi.tech, plus the skip link «Formaya keç» (visible on keyboard focus only). No nav, no secondary buttons.

## Motion and performance
- Scroll scenes are pure CSS scroll-driven animations (`view-timeline: --pin` on each pinned section, per-element `animation-range`), only `transform` and `opacity`, so they run on the compositor with native scroll (no hijacking). Html class `sm` = scroll timelines supported and motion allowed.
- Without scroll timelines (Firefox, older Safari), without JS, or with `prefers-reduced-motion`: the calm static layout (no pinning; the day becomes four full-width moments, the mosaic a grid) with IntersectionObserver reveals.
- `app.js`: ONE rAF loop that runs only while the tilt settles or confetti flies; IO pauses the pass animations off-screen; `html.lite` (<=4 cores, <=4 GB, Save-Data) drops tilt, half the ghost passes and the image zooms; phones also skip the image zooms.
- Measured (local, Playwright + CDP, Intel i5 laptop): CLS 0.000 (desktop and mobile); desktop 1440: 0 main-thread long tasks while scrolling, hero 60 fps, scroll 58 fps; mobile 390 @ 4x CPU, DPR 3: scroll long tasks median max ~75 ms (noisy, worst run 107 ms), hero 53 fps.
- Weights: first screen ~196 KB (+ Google font), JS 18 KB (app.js 7 KB + form.js 9 KB), all images 0.58 MB, whole page < 1 MB.

## Files
- `index.html` all real content (readable without JS).
- `style.css` tokens at the top; scenes A–F; phone rules; static/reduced-motion rules at the end.
- `app.js` scenes, tilt, engraving, product drop, confetti (`window.bqBurst`), `window.bqDone` (date + confetti after 202).
- `form.js` 3-step form, one POST, validation, honeypot, chips, sessionStorage draft, 202/400/429/network states, double-submit lock. Last step button = «Kartımı al».
- `assets/`: wordmark(-white).svg, barcode.png, og.jpg (v2 image), scr-f07.webp (app screen), pol-sac/pol-dirnaq.webp, twenty-800/1400.webp, m-{sac,dirnaq,kirpik,barber,makiyaj,spa}.webp, day-{0800,1240,1800,2300}.webp. Sources: `artifacts/app-redesign-final-v2/img/` (same photos as the emails), re-encoded with cwebp (all ≤ 100 KB).

## Contract
`POST /api/public/salon-interest` (same origin, JSON, `X-PLATFORM: WEB_BOO`): `{ salonName, contactName, phone, email, address, instagram?, preferredTime? (MORNING|AFTERNOON|EVENING|ANY), message?, source, website (honeypot, empty), locale }` -> 202 pass view; 400 `detail` ("field: message; ...") mapped to fields; 429 and network/5xx -> retry banner. `source` from `?src=` / `?utm=`, default `invite-2026-11`.

## Deploy (lead)
`business/outreach/deploy-outreach.sh landing`. Links to confirm live: `/legal/terms`, `/legal/privacy`, `mailto:support@getbooqi.tech`.

## Local test
`python3 -m http.server 8731 --directory apps/landing`, open http://localhost:8731/ilk-20/, mock the endpoint with Playwright `page.route` (never post test leads to the live endpoint).
