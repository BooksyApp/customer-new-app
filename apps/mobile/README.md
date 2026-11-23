# booqi mobile (Expo SDK 57)

## How to release (one button, three releases)

1. GitHub > Actions > **Release** > Run workflow, enter `version` (e.g. 2.0.1). Pushing a tag `v<version>` does the same.
2. Three parallel jobs run and each makes its own GitHub Release: `android-v<version>` (APK + SHA256), `ios-v<version>` (unsigned simulator .app zip until Apple approval), `web-v<version>` (Docker image + standalone tarballs).
3. Web also deploys to **staging only** (new-app.getbooqi.tech) over a forced-command SSH key, checks `/`, `/search`, `/feed` for 200 and rolls back by itself on failure. Manual rollback: `ssh deploy@72.61.87.240 ...` then `/opt/booqi-staging/deploy.sh rollback newweb` (the old booqi-web-next repo remains as fallback).
4. Android: optional `abi` input (`x86_64` for Ramus/emulator, `arm64-v8a` for phones, `both`). Firebase `testers` distribution runs when secret `FIREBASE_SERVICE_ACCOUNT_JSON` exists; otherwise run locally: `npx -y firebase-tools@14 appdistribution:distribute <apk> --app 1:209520070443:android:115a38c4ace2c2b9757f6e --groups testers`.
5. Ramus (Android cloud emulator, limited minutes) is NOT automated; start a session by hand with the x86_64 APK. iOS has no Ramus (Android-only).
6. Minutes: Linux 1x, macOS 10x (free plan 2000 min). Android keystore secrets are set; the signature differs from EAS 2.0.0, so uninstall it first and back up the keystore.

### iOS after Apple Developer approval
Add repo secrets: `IOS_CERTIFICATE_P12_BASE64` (distribution cert), `IOS_CERTIFICATE_PASSWORD`, `IOS_PROVISIONING_PROFILE_BASE64`, `IOS_PROVISIONING_PROFILE_NAME`, `IOS_TEAM_ID`, `IOS_GOOGLE_SERVICE_INFO_PLIST_BASE64`, `APPSTORE_API_KEY_P8_BASE64`, `APPSTORE_API_KEY_ID`, `APPSTORE_API_ISSUER_ID` (App Store Connect API key). Then set repo variable `IOS_SIGNING_READY=true`; the signed job replaces the simulator job.

## Icons

Icons are [Phosphor Icons](https://github.com/phosphor-icons/core) (MIT, (c) Phosphor Icons), `regular` at rest and `fill` when active/selected. Only the used paths are in `src/theme/iconData.ts`; `<Icon name filled />` in `src/components/Icon.tsx`.
