#!/bin/sh
# Staging deploy of apps/web (new-app.getbooqi.tech). NOT run during the restructure; the cut-over is the founder's decision.
# Ships the npm-workspaces monorepo subset that Dockerfile.web needs (apps/web, packages/shared, root manifests),
# staged from HEAD as a tar whose root holds a Dockerfile (renamed from Dockerfile.web) and a dir named booqi-web-<sha>-<ts>.
# The remote deploy.sh must accept this layout (monorepo root, Dockerfile at root, not the old apps/web-only tar). Verify on cut-over.
set -e
cd "$(dirname "$0")/.."
git push -q origin main
sha=$(git rev-parse --short=7 HEAD)
d=/opt/booqi-staging/incoming/booqi-web-$sha-$(date -u +%Y%m%d%H%M%S)-$$
K="-i $HOME/.ssh/booqi_staging_ed25519 -o IdentitiesOnly=yes"
tmp=$(mktemp -d)
trap 'rm -rf "$tmp"' EXIT
git archive --format=tar HEAD apps/web packages/shared package.json package-lock.json Dockerfile.web | tar -x -C "$tmp"
mv "$tmp/Dockerfile.web" "$tmp/Dockerfile"
COPYFILE_DISABLE=1 tar -C "$tmp" -c . | ssh $K deploy@72.61.87.240 "mkdir -p $d && tar -x -C $d && cd /opt/booqi-staging && nice -n 10 ./deploy.sh newweb $d" | tail -2
ssh $K deploy@72.61.87.240 'cd /opt/booqi-staging && ./deploy.sh status | grep newweb'
