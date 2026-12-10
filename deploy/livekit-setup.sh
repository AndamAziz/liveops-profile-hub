#!/usr/bin/env bash
# Runs our own LiveKit media server on this VPS (free, no minute limits) and points Kurd Tik at it.
# Before running: add a DNS A record for the media domain (default lk.andam.uk) to this server's IP.
# Run as root:  sudo bash /var/www/kurdtik/deploy/livekit-setup.sh [domain]
# Safe to run again: it keeps the keys it made the first time. The LiveKit Cloud settings are kept in
# /etc/kurdtik.env.livekit-cloud.bak, so switching back is: cp that file to /etc/kurdtik.env and
# systemctl restart kurdtik.
set -euo pipefail
DOMAIN="${1:-lk.andam.uk}"
APP_DIR=/var/www/kurdtik
APP_ENV=/etc/kurdtik.env
LK_CONF=/etc/livekit.yaml
WEBHOOK_URL="https://tik.andam.uk/api/public/livekit/webhook"

say() { printf '\n\033[1m== %s\033[0m\n' "$*"; }
fail() { printf '\n\033[31mFAILED: %s\033[0m\n' "$*"; exit 1; }
[ "$(id -u)" = 0 ] || fail "run with sudo"
[ -f "$APP_ENV" ] || fail "$APP_ENV not found"

say "1/8 DNS: $DOMAIN must point to this server"
LOCAL_IPS=" $(hostname -I 2>/dev/null) "
DNS_IP=$(getent ahostsv4 "$DOMAIN" | awk 'NR==1{print $1}' || true)
echo "this server: ${LOCAL_IPS# }  $DOMAIN: ${DNS_IP:-(no record)}"
[ -n "$DNS_IP" ] || fail "add an A record: $DOMAIN -> this server's public IP, wait a few minutes, run again"
case "$LOCAL_IPS" in
  *" $DNS_IP "*) ;;
  *)
    PUBLIC_IP=$(curl -4 -fsS --max-time 8 https://api.ipify.org || true)
    [ "$DNS_IP" = "$PUBLIC_IP" ] || fail "$DOMAIN points to $DNS_IP, not to this server (${PUBLIC_IP:-unknown}). Turn off any proxy (e.g. Cloudflare orange cloud) for it."
    ;;
esac
NODE_IP="$DNS_IP"

say "2/8 Installing livekit-server"
if ! command -v livekit-server >/dev/null; then
  curl -fsSL https://get.livekit.io | bash
fi
livekit-server --version

say "3/8 Keys and config ($LK_CONF)"
id livekit >/dev/null 2>&1 || useradd --system --no-create-home --shell /usr/sbin/nologin livekit
if [ -f "$LK_CONF" ] && grep -q '^keys:' "$LK_CONF"; then
  KEY=$(awk '/^keys:/{getline; sub(/^ +/,""); split($0,a,": "); print a[1]; exit}' "$LK_CONF")
  SECRET=$(awk '/^keys:/{getline; sub(/^ +/,""); split($0,a,": "); print a[2]; exit}' "$LK_CONF")
  echo "keeping the existing key ${KEY:0:3}…"
else
  KEY="API$(openssl rand -hex 6)"
  SECRET=$(openssl rand -base64 48 | tr -dc 'A-Za-z0-9' | cut -c1-43)
  echo "made a new key ${KEY:0:3}… (secret stays on this server)"
fi
[ -n "$KEY" ] && [ ${#SECRET} -ge 32 ] || fail "could not read or make the LiveKit key"
umask 077
cat > "$LK_CONF" <<EOF
# Kurd Tik media server (written by deploy/livekit-setup.sh)
port: 7880
rtc:
  tcp_port: 7881
  port_range_start: 50000
  port_range_end: 60000
  node_ip: $NODE_IP
  use_external_ip: false
keys:
  $KEY: $SECRET
webhook:
  api_key: $KEY
  urls:
    - $WEBHOOK_URL
logging:
  level: info
EOF
chown livekit:livekit "$LK_CONF"
chmod 600 "$LK_CONF"

say "4/8 System service"
cat > /etc/sysctl.d/60-livekit.conf <<'EOF'
net.core.rmem_max=5000000
net.core.wmem_max=5000000
EOF
sysctl -q --system || true
cat > /etc/systemd/system/livekit.service <<'EOF'
[Unit]
Description=LiveKit media server (Kurd Tik)
After=network-online.target
Wants=network-online.target

[Service]
Type=simple
User=livekit
Group=livekit
ExecStart=/usr/local/bin/livekit-server --config /etc/livekit.yaml
Restart=always
RestartSec=3
LimitNOFILE=65536

[Install]
WantedBy=multi-user.target
EOF
LK_BIN=$(command -v livekit-server)
[ "$LK_BIN" = /usr/local/bin/livekit-server ] || sed -i "s#/usr/local/bin/livekit-server#$LK_BIN#" /etc/systemd/system/livekit.service
systemctl daemon-reload
systemctl enable --now livekit
systemctl restart livekit
for _ in $(seq 1 20); do curl -fsS -o /dev/null http://127.0.0.1:7880/ && break; sleep 1; done
curl -fsS -o /dev/null http://127.0.0.1:7880/ || { journalctl -u livekit -n 30 --no-pager; fail "livekit did not start"; }
echo "livekit is running"

say "5/8 Firewall"
if command -v ufw >/dev/null && ufw status | grep -q "Status: active"; then
  ufw allow 80/tcp >/dev/null; ufw allow 443/tcp >/dev/null
  ufw allow 7881/tcp >/dev/null; ufw allow 50000:60000/udp >/dev/null
  echo "ufw: opened 7881/tcp and 50000-60000/udp"
else
  echo "ufw is not active (nothing to open here)"
fi
echo "If your VPS provider has its own firewall panel, open there too: TCP 7881 and UDP 50000-60000."

say "6/8 nginx + HTTPS for $DOMAIN"
cat > "/etc/nginx/sites-available/$DOMAIN" <<EOF
server {
    listen 80;
    listen [::]:80;
    server_name $DOMAIN;

    location / {
        proxy_pass http://127.0.0.1:7880;
        proxy_http_version 1.1;
        proxy_set_header Host \$host;
        proxy_set_header X-Real-IP \$remote_addr;
        proxy_set_header X-Forwarded-For \$proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto \$scheme;
        proxy_set_header Upgrade \$http_upgrade;
        proxy_set_header Connection "upgrade";
        proxy_read_timeout 86400s;
        proxy_send_timeout 86400s;
    }
}
EOF
ln -sf "/etc/nginx/sites-available/$DOMAIN" "/etc/nginx/sites-enabled/$DOMAIN"
nginx -t
systemctl reload nginx
if [ ! -d "/etc/letsencrypt/live/$DOMAIN" ]; then
  certbot --nginx -d "$DOMAIN" --non-interactive --agree-tos --redirect --register-unsafely-without-email \
    || fail "certbot could not get a certificate for $DOMAIN (check the DNS record and port 80)"
fi
systemctl reload nginx
curl -fsS -o /dev/null "https://$DOMAIN/" || fail "https://$DOMAIN does not answer yet"
echo "https://$DOMAIN answers"

say "7/8 Pointing Kurd Tik at wss://$DOMAIN"
[ -f "$APP_ENV.livekit-cloud.bak" ] || cp -p "$APP_ENV" "$APP_ENV.livekit-cloud.bak"
TMP=$(mktemp)
grep -vE '^(LIVEKIT_URL|LIVEKIT_API_KEY|LIVEKIT_API_SECRET)=' "$APP_ENV" > "$TMP" || true
{
  echo "LIVEKIT_URL=wss://$DOMAIN"
  echo "LIVEKIT_API_KEY=$KEY"
  echo "LIVEKIT_API_SECRET=$SECRET"
} >> "$TMP"
cat "$TMP" > "$APP_ENV"
rm -f "$TMP"
systemctl restart kurdtik
sleep 2

say "8/8 Check"
set -a; . "$APP_ENV"; set +a
cd "$APP_DIR" && node deploy/check-livekit.mjs
printf '\n\033[32mDone. LIVE now uses your own media server at wss://%s (no minute limit).\033[0m\n' "$DOMAIN"
echo "Logs: journalctl -u livekit -f"
