#!/usr/bin/env bash
# Staging release for Firebase App Distribution.
# Bumps the patch version (1.0.0 -> 1.0.1 ...), builds an Android APK on EAS
# (versionCode is auto-incremented remotely), and sends it to the "testers" group.
# Usage: scripts/release-staging.sh "release notes"
set -euo pipefail
cd "$(dirname "$0")/.."
NOTES="${1:-}"
FIREBASE_ANDROID_APP_ID="1:209520070443:android:115a38c4ace2c2b9757f6e"
GROUP="testers"

[ -z "$(git status --porcelain -- app.json)" ] || { echo "app.json has uncommitted changes"; exit 1; }

VERSION=$(node -e '
const fs=require("fs");const p="app.json";const j=JSON.parse(fs.readFileSync(p));
const v=j.expo.version.split(".").map(Number);v[2]+=1;j.expo.version=v.join(".");
fs.writeFileSync(p,JSON.stringify(j,null,2)+"\n");console.log(j.expo.version);')
git commit -q -m "release: staging $VERSION" -- app.json
echo "Version $VERSION"

eas build -p android --profile staging --non-interactive --wait
URL=$(eas build:list -p android --limit 1 --non-interactive --json \
  | node -e 'const b=JSON.parse(require("fs").readFileSync(0))[0];if(b.status!=="FINISHED")process.exit(1);console.log(b.artifacts.applicationArchiveUrl)')
TMP=$(mktemp -d)
curl -sL -o "$TMP/customer-new-app-$VERSION.apk" "$URL"
if [ "${SKIP_DIST:-}" = 1 ]; then echo "APK: $TMP/customer-new-app-$VERSION.apk (not distributed)"; exit 0; fi
npx -y firebase-tools@14 appdistribution:distribute "$TMP/customer-new-app-$VERSION.apk" \
  --app "$FIREBASE_ANDROID_APP_ID" --groups "$GROUP" \
  --release-notes "customer-new-app $VERSION${NOTES:+ — $NOTES}"
git tag "staging-v$VERSION"
echo "Done: $VERSION sent to $GROUP"
