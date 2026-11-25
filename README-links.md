# Links, referral code, permissions (customer-new-app)

## Referral code flow
- Backend (not in this repo, already live on staging branch): every user has `users.referral_code`; `GET /api/referral/me` returns `{code, link, ...}`; `POST /api/public/auth/register/customer` accepts optional `referralCode` (unknown/own code ignored, never blocks signup).
- Mobile: `src/lib/ref-links.ts` listens for `booqi://invite?ref=`, `booqi://salon/<id>?ref=`, `https://getbooqi.tech/{invite,salon,r}` and stores the code (AsyncStorage `booqi.ref`) until sign-up. A signed-in user ignores it. `AuthForm` signup shows an optional "Tovsiyə kodu" field prefilled from the stored code and sends `referralCode`, then clears it.
- Web: `/invite?ref=CODE` (apps/web/src/app/invite) tries `booqi://invite`, falls back to `/signin?mode=up&ref=CODE`; the web sign-up form has the same optional field (prefilled from `?ref=`).
- Sharing: invite = `https://getbooqi.tech/invite?ref=CODE` (Mən -> Dostları dəvət et, `app/account/invite.tsx`); salon = "<Ad>-ni booqi-də gör: https://getbooqi.tech/salon/<id-or-slug>?ref=<my code>".

## Opening https links in the installed app
- `app.json`: Android intentFilters (autoVerify, host getbooqi.tech, /salon, /invite, /r/) and iOS `associatedDomains: applinks:getbooqi.tech`.
- Verification files served by apps/web: `public/.well-known/assetlinks.json` and `public/.well-known/apple-app-site-association` (placeholders).
- TODO founder must provide: (1) Android release signing SHA-256 certificate fingerprint (replace `TODO:REPLACE_WITH_RELEASE_SIGNING_SHA256`); (2) Apple Team ID (replace `TODO_TEAMID`); (3) the staging Caddyfile/web must serve `/.well-known/apple-app-site-association` with `Content-Type: application/json` and no redirect (not done in this task). Until then https links open the web page, whose script tries `booqi://` first.

## Permissions
- `expo-image-picker` + `expo-location` config plugins carry Azerbaijani texts; Android adds READ_MEDIA_IMAGES, CAMERA.
- First launch: `PermissionIntro` sheet (map location + gallery), then OS prompts. Later: `src/lib/permissions.ts` (`ensureLocation` in the search map, `ensurePhotos` in `pick-photo.ts`); a permanently denied permission shows "Ayarlara keç" (Linking.openSettings).
