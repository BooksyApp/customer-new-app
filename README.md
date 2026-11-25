# customer-new-app

Customer app and web for booqi, as one npm workspaces monorepo.

## Structure

```
apps/web/        Next.js customer site (new-app.getbooqi.tech)
apps/mobile/     Expo customer app (metro monorepo config, eas.json)
packages/shared/ @booqi/shared, code used by both apps
Dockerfile.web   Docker build for apps/web, built from the repo root
scripts/         deploy-web.sh (staging deploy, not run during the restructure)
```

## Commands

Run from the repo root:

```sh
npm install            # installs all workspaces, one root lockfile
npm run web:dev        # apps/web dev server
npm run web:build      # apps/web production build
npm run mobile:start   # apps/mobile Expo dev server
npm run typecheck      # tsc --noEmit in every workspace that has a typecheck script
```

## packages/shared (@booqi/shared)

Code that both apps import, with no app-specific runtime: locales, dates, format,
category glyphs, brand fallback, and the API core (`@booqi/shared/api/core`).
Entry points are listed in `packages/shared/package.json` `exports`. It is TypeScript
source, not a build output: Next compiles it through `transpilePackages`, and Metro
resolves it directly.

## Environment variables

Names only; values are not kept in the repo.

- `NEXT_PUBLIC_API_BASE`, `NEXT_PUBLIC_SITE_URL`, `NEXT_PUBLIC_USE_MOCKS` (apps/web)
- `EXPO_PUBLIC_API_BASE`, `EXPO_PUBLIC_USE_MOCKS` (apps/mobile)

`NEXT_PUBLIC_*` values are inlined at build time, so for the Docker image they are
passed as build args, not at run time.

`Dockerfile.web` is UNVERIFIED: its deps stage (`npm ci -w apps/web -w packages/shared`)
has run, but the full image build was not completed. The build stage was missing the
root `package.json` and was fixed, and the rebuild was cancelled before it finished.
`apps/web` itself builds with `next build` and emits `.next/standalone/apps/web/server.js`.

## Mobile notes

- Metro is configured for the monorepo (watch folders and `packages/shared` resolution).
- `eas.json` lives in `apps/mobile`. Run every EAS command from `apps/mobile`.
- `eas init` and `eas build` are blocked pending the founder's decision.

## Web cut-over (founder decision, not done)

1. `apps/web` history is kept via git subtree from `booqi-web-next`.
2. `booqi-web-next` keeps serving new-app.getbooqi.tech until the cut-over.
3. Steps:
   1. Verify that the remote `deploy.sh` accepts the monorepo tar that `scripts/deploy-web.sh` builds (Dockerfile at the root, `apps/web` and `packages/shared` inside).
   2. Run `scripts/deploy-web.sh` against staging.
   3. Smoke-check the key pages on staging.
   4. Archive `booqi-web-next`.

Note: React is pinned to 19.2.3 for web (it was 19.0.0 in `booqi-web-next`) because npm
workspaces hoist one React version for both apps.

## How to release
1. GitHub > Actions > **Release** > **Run workflow** (branch main).
2. Set **version** (default = apps/mobile/app.json version, e.g. 2.0.1).
3. Tick the platforms: **android**, **web** (default on), **ios** (default off, macOS minutes cost 10x).
4. Optional: **abi** (both / x86_64 / arm64-v8a), **distribute** (Firebase testers), **deploy** (web to STAGING new-app.getbooqi.tech).
5. Run. The run title shows `Release v2.0.1 → android web`; each job is named with its tag and the Summary lists tag, release URL and artifact.
6. Tags/releases created per platform: `android-v<ver>`, `ios-v<ver>`, `web-v<ver>` (notes = commits since the previous tag of that platform). Pushing such a tag releases only that platform.
7. iOS is an unsigned simulator .app until repo variable `IOS_SIGNING_READY=true` and the Apple secrets (APPLE_TEAM_ID, ASC_KEY_ID, ASC_ISSUER_ID, ASC_KEY_P8) exist; then it goes to TestFlight. See the iOS section.
8. Web rollback (staging): `ssh -i ~/.ssh/booqi_staging_ed25519 deploy@72.61.87.240 rollback` (forced command; or `./deploy.sh rollback newweb` on the VPS). A failed verification (/, /search, /feed must be 200) rolls back automatically.
9. Android rollback: install the previous `android-v*` release APK (versionCode only grows).
10. Required secrets: ANDROID_KEYSTORE_*, ANDROID_KEY_*, STAGING_SSH_KEY/HOST/USER/KNOWN_HOSTS, FIREBASE_SERVICE_ACCOUNT_JSON (Firebase upload is skipped with a warning if missing).

## iOS
TestFlight-a çatdırılma (Azərbaycanca, ətraflı: `apps/mobile/README-ios.md`). Qısa:
1. developer.apple.com -> Account -> Membership: proqram Active olsun, **Team ID**-ni kopyala.
2. Certificates, Identifiers & Profiles -> Identifiers -> "+" -> App ID `az.booqi.app` (capability seçmə).
3. App Store Connect -> Users and Access -> Integrations -> App Store Connect API -> Team Keys -> "+" (Access: App Manager) -> `.p8`-i bir dəfə endir, Key ID və Issuer ID-ni qeyd et.
4. App Store Connect -> Apps -> "+" -> New App: iOS, `booqi`, Bundle ID `az.booqi.app`, SKU `booqi-customer`.
5. Secret-lər: `gh secret set APPLE_TEAM_ID|ASC_KEY_ID|ASC_ISSUER_ID -R BooksyApp/customer-new-app --body ...` və `base64 -i AuthKey_XXXX.p8 | gh secret set ASC_KEY_P8 -R BooksyApp/customer-new-app`.
6. `gh variable set IOS_SIGNING_READY --body true -R BooksyApp/customer-new-app`.
7. Actions -> Release -> Run workflow: `ios` + `version`.
8. App Store Connect -> TestFlight -> Internal Testing: testerləri əlavə et; telefonda TestFlight tətbiqi.
