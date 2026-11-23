# İlk 20 salon: dəvət səhifəsi v5 «Bir ekran. Hər dəfə bir sual.» (statik)

Static page for https://getbooqi.tech/ilk-20/. No build, no dependencies, no framework. Azerbaijani only, `noindex, nofollow`. Previous versions: `../_backup-v4/` (v4, commit 5404c7d), `../_backup-v3/`, `../_backup-v2/`.

## Why v5 (founder's verdict on v4)
v4 was too long, the first screen did not say what it wanted, and its button only scrolled. v5 removes everything that is not the one action: one full-viewport screen, one question at a time, every press visibly writes an answer onto the pass.

## The screen
- Headline «Salonunuza onlayn rezerv. İlk 20-dən biri olun.», one supporting line, the tag «Demo versiya · ilk 20 salonla başlayırıq», the holographic Qurucu Salon pass (19 faint passes fanned behind it), ONE input «Salonunuzun adı», ONE button «Kartımı hazırla», the note «5 qısa sual, 1 dəqiqə. Sonra komandamız sizə e-poçtla yazır.»
- The button never scrolls. Each press engraves the answer on the pass (cover sweep with a bright nib + sheen + spring bounce, the pass tilts toward the viewer) and the next question slides in. The intro block folds away (FLIP) so the question takes the screen.
- Steps: 1 Salonun adı → 2 «Sizinlə kim danışsın?» → 3 «Hansı nömrəyə zəng edək?» (tel) → 4 «Sizə hansı ünvana yazaq?» (email) → 5 «Salon harada yerləşir?» → 6 «İstəsəniz əlavə edin» (Instagram, time chips, message; `Keç` sends without them, `Göndər` sends with them) → «Kartınız hazırdır.» + confetti + HAZIR stamp + date + share button (system share sheet, else copies `https://getbooqi.tech/ilk-20/`).
- The pass fills: salon name → contact name → phone hint (`050 ••• •• 67`) → e-mail hint (`l•••@salon.az`) → address small print.
- Below the fold (optional, ≤ 0.65 viewport): three facts (zəngsiz rezerv; bir təqvim; «Gecikirəm» bildirişi), six category photos, footer (Şərtlər, Məxfilik, support@getbooqi.tech).
- Controls: step button, Geri, Keç, 4 time chips, share. Links: 3 footer links. No nav.
- Without JS: headline, pass, facts and «Kart üçün bizə yazın: support@getbooqi.tech» (mailto) instead of the form.

## Contract
`POST /api/public/salon-interest` (same origin, JSON, `X-PLATFORM: WEB_BOO`): `{ salonName, contactName, phone, email, address, instagram?, preferredTime? (MORNING|AFTERNOON|EVENING|ANY), message?, source, website (honeypot, empty), locale: "az" }`. 202 → done; 400 `detail` ("field: msg; …") or `errors` → jumps back to the step owning the first failing field; 429 / network → message + «Yenidən cəhd et» on the same button; double-submit lock; sessionStorage draft `ilk20-v5` restores the step and answers after a refresh. `source` from `?src=`/`?utm=`, default `invite-2026-11`.

## Motion and performance
- Only transform/opacity animate (exception: the 0.7 s wordmark stroke draw in the opening). One rAF loop (tilt + spring + confetti) that sleeps when still. Opening < 1.2 s, any key/tap ends it, the input is usable from the first frame.
- Mobile/lite: no drifting light, no particles, 7 static ghost passes, no shimmer. `prefers-reduced-motion`: same steps, no animation.
- Perf lessons: an SVG feTurbulence grain cost ~0.5 s per step (replaced by `assets/grain.png`, 4 KB); per-letter spans exploded the layer count (replaced by one cover sweep); `preserve-3d` + many shimmer layers made Layerize ~190 ms at 4x CPU.
- Weights: first screen ~216 KB incl. Google font; JS 16 KB (`app.js`); CSS 22 KB; whole page ~0.6 MB.

## Files
`index.html`, `style.css`, `app.js`; `assets/`: wordmark.svg, wordmark-white.svg (unused, kept), barcode.png, grain.png, og.jpg (1200x630, v5 pass), m-{sac,dirnaq,kirpik,barber,makiyaj,spa}.webp.

## Deploy (lead)
`business/outreach/deploy-outreach.sh landing`. Links to confirm live: `/legal/terms`, `/legal/privacy`.

## Local test
`python3 -m http.server 8731 --directory apps/landing`, open http://localhost:8731/ilk-20/, mock the endpoint with Playwright `page.route` (never post test leads to the live endpoint).
