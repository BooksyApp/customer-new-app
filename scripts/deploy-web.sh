#!/bin/sh
# Staging deploy of apps/web (new-app.getbooqi.tech). NOT run during the restructure; the cut-over is the founder's decision.
# The VPS deploy.sh expects a tar whose root is the Next.js app and a dir named booqi-web-<sha>-<ts>.
set -e
cd "$(dirname "$0")/.."
git push -q origin main
sha=$(git rev-parse --short=7 HEAD)
d=/opt/booqi-staging/incoming/booqi-web-$sha-$(date -u +%Y%m%d%H%M%S)-$$
K="-i $HOME/.ssh/booqi_staging_ed25519 -o IdentitiesOnly=yes"
# apps/web only (packages/shared is bundled in by the web build; see README for the cut-over note)
git archive --format=tar HEAD:apps/web | ssh $K deploy@72.61.87.240 "mkdir -p $d && tar -x -C $d && cd /opt/booqi-staging && nice -n 10 ./deploy.sh newweb $d" | tail -2
ssh $K deploy@72.61.87.240 'cd /opt/booqi-staging && ./deploy.sh status | grep newweb'
