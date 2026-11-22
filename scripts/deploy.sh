#!/bin/sh
# Staging deploy (new-app.getbooqi.tech). deploy.sh on the VPS insists on the name booqi-web-<sha>-<ts>.
set -e
cd "$(dirname "$0")/.."
git push -q origin main
sha=$(git rev-parse --short=7 HEAD)
d=/opt/booqi-staging/incoming/booqi-web-$sha-$(date -u +%Y%m%d%H%M%S)-$$
K="-i $HOME/.ssh/booqi_staging_ed25519 -o IdentitiesOnly=yes"
git archive --format=tar HEAD | ssh $K deploy@72.61.87.240 "mkdir -p $d && tar -x -C $d && cd /opt/booqi-staging && nice -n 10 ./deploy.sh newweb $d" | tail -2
ssh $K deploy@72.61.87.240 'cd /opt/booqi-staging && ./deploy.sh status | grep newweb'
