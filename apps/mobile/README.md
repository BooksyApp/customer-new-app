# booqi mobile (Expo SDK 57)

## Release via GitHub Actions

EAS cloud builds are not used (quota). Builds run natively on GitHub Actions (`.github/workflows/`):

| Workflow | Purpose |
|---|---|
| `ci.yml` | PR / push to main: typecheck, Expo config check, web build. No native build. |
| `release.yml` | Manual. Inputs `version`, `platforms` (android,ios,web), `abi` (both / x86_64 / arm64-v8a). Creates one GitHub Release per platform: `v<version>-android`, `-ios`, `-web`. |
| `_android.yml` | Gradle `assembleRelease`, signed with the repo keystore secrets; APK + SHA256. Also runnable alone. |
| `_ios.yml` | Until Apple approval: unsigned simulator `.app` zip (simulator only). After approval: signed IPA + TestFlight. |
| `_web.yml` | Docker image tarball (Dockerfile.web) + standalone build tarball. Not deployed. |
| `deploy-web-staging.yml` | Wired, disabled until `WEB_DEPLOY_READY=true`. |

Minutes: Linux 1x, macOS 10x (free plan: 2000 min). Run iOS rarely. Use `abi=x86_64` (Ramus) or `arm64-v8a` (phones) to roughly halve the Android native compile.

Android secrets (set): `ANDROID_KEYSTORE_BASE64`, `ANDROID_KEYSTORE_PASSWORD`, `ANDROID_KEY_ALIAS`, `ANDROID_KEY_PASSWORD`. The signature differs from the old EAS 2.0.0 build: uninstall it first. Back up the keystore; losing it means users must reinstall.

Distribute to Firebase (staging): `npx -y firebase-tools@14 appdistribution:distribute <apk> --app 1:209520070443:android:115a38c4ace2c2b9757f6e --groups testers`.

### iOS after Apple Developer approval
Add repo secrets: `IOS_CERTIFICATE_P12_BASE64` (distribution cert), `IOS_CERTIFICATE_PASSWORD`, `IOS_PROVISIONING_PROFILE_BASE64`, `IOS_PROVISIONING_PROFILE_NAME`, `IOS_TEAM_ID`, `IOS_GOOGLE_SERVICE_INFO_PLIST_BASE64`, `APPSTORE_API_KEY_P8_BASE64`, `APPSTORE_API_KEY_ID`, `APPSTORE_API_ISSUER_ID` (App Store Connect API key). Then set repo variable `IOS_SIGNING_READY=true`; the signed job replaces the simulator job.

### Web: staging deploy and cut-over (founder decides)
1. Add secrets `DEPLOY_SSH_KEY`, `DEPLOY_HOST`, `DEPLOY_USER`; set variable `WEB_DEPLOY_READY=true`.
2. Run `deploy-web-staging.yml` with a released `version` (starts a separate `web-new` container; adjust the compose path in the workflow).
3. Verify on the container port, then change the Caddy upstream for `new-app.getbooqi.tech` and reload Caddy. Rollback: point Caddy back and `docker compose stop web-new`.
