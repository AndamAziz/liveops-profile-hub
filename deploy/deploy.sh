#!/usr/bin/env bash
# Update and restart Kurd Tik on the VPS. Run as root: sudo bash /var/www/kurdtik/deploy/deploy.sh
set -euo pipefail
APP_DIR=/var/www/kurdtik
BRANCH="${BRANCH:-claude/zen-darwin-4arou9}"
export PATH="/root/.bun/bin:$HOME/.bun/bin:$PATH"

cd "$APP_DIR"
if [ "${KT_DEPLOY_FRESH:-0}" != 1 ]; then
  git fetch origin "$BRANCH"
  git checkout -B "$BRANCH" "origin/$BRANCH"
  # Go on with the deploy steps of the version just fetched (bash would keep reading the old file).
  KT_DEPLOY_FRESH=1 exec bash "$APP_DIR/deploy/deploy.sh" "$@"
fi
bun install --frozen-lockfile
# Sounds (a song added to a post or story, photo posts, using another post's sound) are mixed on
# this server with ffmpeg. Installed once; if it cannot be installed the site still updates and
# only the sound tools stay hidden until it is.
if ! command -v ffmpeg >/dev/null 2>&1 || ! command -v ffprobe >/dev/null 2>&1; then
  echo "installing ffmpeg (sounds and photo posts)..."
  if ! (export DEBIAN_FRONTEND=noninteractive; apt-get update -qq && apt-get install -y -qq --no-install-recommends ffmpeg) >/dev/null 2>&1; then
    echo "note: ffmpeg could not be installed; sounds stay off until it is (apt-get install ffmpeg)"
  fi
fi
# Picture check (videos, photo posts, stories, profile photos, covers, LIVE backgrounds): an
# open NSFW model (AdamCodd/vit-base-nsfw-detector, Apache-2.0, int8 ONNX) runs on this server
# through deploy/moderation/nsfw-worker.mjs; nothing is sent anywhere else. Installed once into
# /var/lib/kurdtik/nsfw (the model is checked by its sha256); if it cannot be installed the site
# still updates and posts go out unchecked until it is (the server log says so).
bash "$APP_DIR/deploy/moderation/install-nsfw.sh" "$APP_DIR" ||
  echo "note: the picture check could not be installed; posts are not checked until it is"
# Build in a separate copy, so the running server keeps serving every file (gift videos,
# pictures, the APK) until the finished build is swapped in with one rename.
BUILD_DIR=/var/www/kurdtik-build
rm -rf "$BUILD_DIR" .output-failed
mkdir -p "$BUILD_DIR"
tar -C "$APP_DIR" --exclude=./.output --exclude=./.output-old --exclude=./.output-prev \
  --exclude=./.output-failed --exclude=./node_modules --exclude=./.git --exclude=./android \
  -cf - . | tar -C "$BUILD_DIR" -xf -
ln -sfn "$APP_DIR/node_modules" "$BUILD_DIR/node_modules"
# Lovable's config builds for Cloudflare by default; the VPS runs the Node server preset.
(cd "$BUILD_DIR" && NITRO_PRESET=node-server bun run build)
chown -R www-data:www-data "$BUILD_DIR/.output"

# Test the new version before it replaces the site: it runs on a spare port with the site's own
# settings (KT_SMOKE=1: no background work such as sending pushes) and must answer the key pages
# and app APIs (deploy/smoke-check.sh). If a check fails, stop here: the site keeps running.
SMOKE=kurdtik-smoke
SMOKE_PORT=3299
while ss -ltn "sport = :$SMOKE_PORT" 2>/dev/null | grep -q LISTEN; do SMOKE_PORT=$((SMOKE_PORT + 1)); done
stop_smoke() {
  systemctl stop "$SMOKE" 2>/dev/null || true
  systemctl reset-failed "$SMOKE" 2>/dev/null || true
}
stop_smoke
if systemd-run --quiet --unit="$SMOKE" -p EnvironmentFile=/etc/kurdtik.env \
  -p User=www-data -p Group=www-data -p WorkingDirectory="$BUILD_DIR" -p TimeoutStopSec=10 \
  -E NODE_ENV=production -E HOST=127.0.0.1 -E PORT="$SMOKE_PORT" -E KT_SMOKE=1 \
  /usr/bin/node "$BUILD_DIR/.output/server/index.mjs"; then
  echo "checking the new version before it goes live..."
  if ! bash "$APP_DIR/deploy/smoke-check.sh" "http://127.0.0.1:$SMOKE_PORT"; then
    journalctl -u "$SMOKE" -n 30 --no-pager || true
    stop_smoke
    rm -rf "$BUILD_DIR"
    echo "STOPPED: the new version did not pass its check. The site keeps running the previous version."
    exit 1
  fi
  stop_smoke
else
  echo "note: the check of the new version could not start; going on without it"
fi

# Keep the previous build's hashed files: tabs opened before this deploy still load them.
if [ -d .output/public/assets ]; then
  cp -an .output/public/assets/. "$BUILD_DIR/.output/public/assets/" 2>/dev/null || true
fi
# The previous build stays as .output-prev until the new one answers after the restart.
rm -rf .output-old .output-prev
if [ -d .output ]; then mv .output .output-prev; fi
mv "$BUILD_DIR/.output" .output
rm -rf "$BUILD_DIR"
chown -R www-data:www-data "$APP_DIR/.output"
# Push notifications need one VAPID key pair, made once on this server and kept in /etc/kurdtik.env.
if ! grep -q '^VAPID_PRIVATE_KEY=' /etc/kurdtik.env; then
  { echo; node -e 'const c=require("crypto");const j=c.generateKeyPairSync("ec",{namedCurve:"prime256v1"}).privateKey.export({format:"jwk"});const pub=Buffer.concat([Buffer.from([4]),Buffer.from(j.x,"base64url"),Buffer.from(j.y,"base64url")]).toString("base64url");console.log("VAPID_PUBLIC_KEY="+pub+"\nVAPID_PRIVATE_KEY="+j.d+"\nVAPID_SUBJECT=https://tik.andam.uk")'; } >> /etc/kurdtik.env
  echo "push notification keys added to /etc/kurdtik.env"
fi
# Restarts never wait long (older installs waited 90s for the server to stop, site down).
mkdir -p /etc/systemd/system/kurdtik.service.d
printf '[Service]\nTimeoutStopSec=10\n' > /etc/systemd/system/kurdtik.service.d/stop.conf
# A restart cuts open LIVEs for a few seconds (the apps reconnect by themselves).
hour=$(TZ=Asia/Baghdad date +%H)
if [ "$hour" -ge 17 ] || [ "$hour" -lt 3 ]; then
  echo "note: it is $(TZ=Asia/Baghdad date +%H:%M) in Erbil, a busy time. The quietest time to update is 12:00-16:00."
fi
systemctl daemon-reload
systemctl restart kurdtik
# The site must answer within 30 seconds, otherwise the previous version is put back.
healthy() {
  local code
  for _ in $(seq 1 30); do
    code=$(curl -s -m 3 -o /dev/null -w '%{http_code}' http://127.0.0.1:3210/auth || true)
    [ "$code" = 200 ] && return 0
    sleep 1
  done
  return 1
}
if healthy; then
  rm -rf .output-prev
  echo "local health: 200"
  echo "done: the new version is live"
else
  echo "the new version did not answer after the restart"
  if [ -d .output-prev ]; then
    mv .output .output-failed
    mv .output-prev .output
    systemctl restart kurdtik
    if healthy; then echo "the previous version is running again"; fi
  fi
  exit 1
fi
