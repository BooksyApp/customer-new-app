# İlk 20 salon: dəvət səhifəsi v3 «Adınızı karta yazın» (statik)

Self-contained static page for https://getbooqi.tech/ilk-20/ (invite landing for the first 20 salons). No build step, no dependencies, no framework. Azerbaijani only, `noindex, nofollow`. Previous version: `../_backup-v2/`.

## Concept
One campaign with the invitation email (empty pass) and the confirmation email (pass with the name): the hero IS the holographic Qurucu Salon pass from the confirmation email, re-built in live HTML/CSS (sizes in `cqw`, crisp at any width). The visitor types the salon name, it lands letter by letter on the pass stub while the sheen sweeps over it; the same name fills the form, the customer phone and the salon panel; after a 202 the same pass comes back with «Müraciət · göndərildi» and the headline «Adınız artıq kartdadır.»

## Sections
1. Hero (ink): pass + polaroids, 3D tilt (pointer on desktop, device orientation on phones, CSS idle float otherwise), name input «Karta yaz».
2. «Müştəri sizi belə görəcək» (cream): HTML phone with the typed name, name-seeded cover colours and initials, sample categories (Saç kəsimi, Boyama, Manikür, Qaş; durations, no prices), tap a slot -> confirmed + confetti -> the salon panel card receives the booking.
3. «Bir sistem, iki tərəf» (guava): 10 s silent film of the real app screens (F02, F07, F09, F10, F22, F29; names and prices removed) in a tilting phone.
4. Category marquee + photo mosaic (Saç, Dırnaq, Kirpik, Barber, Makiyaj, Spa), the email's photo grade baked into the WebPs.
5. «Bir gün booqi ilə» pinned (08:00, 12:40, 18:00, 23:00): sky dawn -> night, day photos from the confirmation email, headline word morph.
6. «Niyə məhz 20?» (violet): giant 20 that fills on scroll (CSS view timeline, JS fallback).
7. Üç addım, 8. Form (3 steps), 9. Suallar, 10. «Telefona bir az istirahət verək».

## Files
- `index.html` all real content (renders without JS; the pinned day becomes a plain list).
- `style.css` (~44 KB, ~12 KB gz) tokens at the top; only transform/opacity animate; `prefers-reduced-motion` = calm static version.
- `app.js` (~9.6 KB) one rAF loop (runs only while the pointer/orientation drives a tilt), IntersectionObserver visibility, pinned day steps, video gating (autoplay desktop; phones only without Data Saver and without reduced motion; paused off-screen; pause button), marquee pause, magnets, cursor glow, `html.lite` for <=4 cores or <=4 GB.
- `try.js` (~7.5 KB) the typed-name experience; textContent only, max 60 chars, nothing leaves the browser until the form is sent.
- `form.js` (~10 KB) 3-step form, one POST, validation, honeypot, chips, sessionStorage draft, 202/400/429/network states, double-submit lock, pass + share (Web Share, copy-link fallback).
- `assets/` used: wordmark(-white).svg, m-p7755209/m-p3997381/m-p7755650/m-p7447142/m-p7510147/m-p5938286/m-f01.webp, day-0800/1240/1800/2300.jpg, film.webm (954 KB VP9), film.mp4 (1.07 MB H.264), film-poster.jpg, og.jpg.
  Not used by v3 (kept, safe for the founder to clean): app-f0*.webp, ph-*.webp, scr-*.webp, m-p4625628, m-p7755183, m-p7984962, m-p8467961, m-p8834025, barcode.png.

## Contract
`POST /api/public/salon-interest` (same origin, JSON, `X-PLATFORM: WEB_BOO`): `{ salonName, contactName, phone, email, address, instagram?, preferredTime? (MORNING|AFTERNOON|EVENING|ANY), message?, source, website (honeypot, empty), locale }` -> 202 pass view; 400 `detail` ("field: message; ...") mapped to fields; 429 and network/5xx -> retry banner. `source` from `?src=` / `?utm=`, default `invite-2026-11`. See `business/design/api-next-contracts.md`.

## Deploy (lead)
`business/outreach/deploy-outreach.sh landing`. Serve the folder at `/ilk-20/`. Links to confirm live: `/legal/terms`, `/legal/privacy`, `/`, `mailto:support@getbooqi.tech`. og.jpg is still the v2 image.

## Local test
`python3 -m http.server 8197 --directory apps/landing`, open http://localhost:8197/ilk-20/, mock the endpoint with Playwright `page.route` (never post test leads to the live endpoint).
