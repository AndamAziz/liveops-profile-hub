#!/usr/bin/env bash
# Update and restart Kurd Tik on the VPS. Run as root: sudo bash /var/www/kurdtik/deploy/deploy.sh
set -euo pipefail
APP_DIR=/var/www/kurdtik
BRANCH="${BRANCH:-claude/zen-darwin-4arou9}"
export PATH="/root/.bun/bin:$HOME/.bun/bin:$PATH"

cd "$APP_DIR"
git fetch origin "$BRANCH"
git checkout -B "$BRANCH" "origin/$BRANCH"
bun install --frozen-lockfile
# Build in a separate copy, so the running server keeps serving every file (gift videos,
# pictures, the APK) until the finished build is swapped in with one rename.
BUILD_DIR=/var/www/kurdtik-build
rm -rf "$BUILD_DIR"
mkdir -p "$BUILD_DIR"
tar -C "$APP_DIR" --exclude=./.output --exclude=./.output-old --exclude=./node_modules \
  --exclude=./.git --exclude=./android -cf - . | tar -C "$BUILD_DIR" -xf -
ln -sfn "$APP_DIR/node_modules" "$BUILD_DIR/node_modules"
# Lovable's config builds for Cloudflare by default; the VPS runs the Node server preset.
(cd "$BUILD_DIR" && NITRO_PRESET=node-server bun run build)
# Keep the previous build's hashed files: tabs opened before this deploy still load them.
if [ -d .output/public/assets ]; then
  cp -an .output/public/assets/. "$BUILD_DIR/.output/public/assets/" 2>/dev/null || true
fi
rm -rf .output-old
if [ -d .output ]; then mv .output .output-old; fi
mv "$BUILD_DIR/.output" .output
rm -rf "$BUILD_DIR" .output-old
chown -R www-data:www-data "$APP_DIR/.output"
# Push notifications need one VAPID key pair, made once on this server and kept in /etc/kurdtik.env.
if ! grep -q '^VAPID_PRIVATE_KEY=' /etc/kurdtik.env; then
  { echo; node -e 'const c=require("crypto");const j=c.generateKeyPairSync("ec",{namedCurve:"prime256v1"}).privateKey.export({format:"jwk"});const pub=Buffer.concat([Buffer.from([4]),Buffer.from(j.x,"base64url"),Buffer.from(j.y,"base64url")]).toString("base64url");console.log("VAPID_PUBLIC_KEY="+pub+"\nVAPID_PRIVATE_KEY="+j.d+"\nVAPID_SUBJECT=https://tik.andam.uk")'; } >> /etc/kurdtik.env
  echo "push notification keys added to /etc/kurdtik.env"
fi
# Restarts never wait long (older installs waited 90s for the server to stop, site down).
mkdir -p /etc/systemd/system/kurdtik.service.d
printf '[Service]\nTimeoutStopSec=10\n' > /etc/systemd/system/kurdtik.service.d/stop.conf
systemctl daemon-reload
systemctl restart kurdtik
sleep 2
curl -fsS -o /dev/null -w "local health: %{http_code}\n" http://127.0.0.1:3210/auth
