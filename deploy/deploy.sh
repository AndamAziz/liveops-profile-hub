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
# Keep the previous build's hashed files: tabs opened before this deploy still load them.
OLD_ASSETS=$(mktemp -d)
if [ -d .output/public/assets ]; then cp -a .output/public/assets/. "$OLD_ASSETS/"; fi
# Lovable's config builds for Cloudflare by default; the VPS runs the Node server preset.
NITRO_PRESET=node-server bun run build
cp -an "$OLD_ASSETS/." .output/public/assets/ 2>/dev/null || true
rm -rf "$OLD_ASSETS"
chown -R www-data:www-data "$APP_DIR/.output"
# Push notifications need one VAPID key pair, made once on this server and kept in /etc/kurdtik.env.
if ! grep -q '^VAPID_PRIVATE_KEY=' /etc/kurdtik.env; then
  { echo; node -e 'const c=require("crypto");const j=c.generateKeyPairSync("ec",{namedCurve:"prime256v1"}).privateKey.export({format:"jwk"});const pub=Buffer.concat([Buffer.from([4]),Buffer.from(j.x,"base64url"),Buffer.from(j.y,"base64url")]).toString("base64url");console.log("VAPID_PUBLIC_KEY="+pub+"\nVAPID_PRIVATE_KEY="+j.d+"\nVAPID_SUBJECT=https://tik.andam.uk")'; } >> /etc/kurdtik.env
  echo "push notification keys added to /etc/kurdtik.env"
fi
systemctl restart kurdtik
sleep 2
curl -fsS -o /dev/null -w "local health: %{http_code}\n" http://127.0.0.1:3210/auth
