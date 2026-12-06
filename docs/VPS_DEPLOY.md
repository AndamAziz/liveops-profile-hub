# Deploy Kurd Tik on the VPS (tik.andam.uk)

Ubuntu + Nginx, Node 22, Bun. The app runs as a systemd service on `127.0.0.1:3210`; Nginx proxies
`tik.andam.uk` to it and Certbot adds HTTPS.

> `tik.andam.uk` currently answers "SSH Tunnel Server Running" from an existing Nginx site. Step 5 finds
> that site first: move the tunnel to another subdomain if you still need it.

## 1. Tools (once)

```bash
curl -fsSL https://deb.nodesource.com/setup_22.x | sudo -E bash -
sudo apt-get install -y nodejs git unzip certbot python3-certbot-nginx
curl -fsSL https://bun.sh/install | sudo bash
```

## 2. Code (once)

```bash
sudo git clone -b claude/zen-darwin-4arou9 https://github.com/AndamAziz/liveops-profile-hub.git /var/www/kurdtik
```

## 3. Secrets (once) — never commit this file

```bash
sudo tee /etc/kurdtik.env > /dev/null <<'ENV'
SUPABASE_URL=https://dotovfwpbwjtddbokjua.supabase.co
SUPABASE_PUBLISHABLE_KEY=sb_publishable_anap8El2m5RIFJFuPBd9hg_Cf7f6EaS
SUPABASE_SERVICE_ROLE_KEY=PUT_YOUR_sb_secret_KEY_HERE
ENV
sudo chmod 600 /etc/kurdtik.env
```

## 4. Service (once)

```bash
sudo cp /var/www/kurdtik/deploy/kurdtik.service /etc/systemd/system/kurdtik.service
sudo systemctl daemon-reload
sudo systemctl enable kurdtik
sudo bash /var/www/kurdtik/deploy/deploy.sh
```

The last command installs, builds (`NITRO_PRESET=node-server`) and starts the app; it prints
`local health: 200` when it works.

## 5. Nginx + HTTPS (once)

```bash
sudo grep -rl "tik.andam.uk" /etc/nginx/
```

Disable the old site that line prints (e.g. `sudo rm /etc/nginx/sites-enabled/<that file>`), then:

```bash
sudo cp /var/www/kurdtik/deploy/nginx-tik.andam.uk.conf /etc/nginx/sites-available/tik.andam.uk
sudo ln -sf /etc/nginx/sites-available/tik.andam.uk /etc/nginx/sites-enabled/tik.andam.uk
sudo nginx -t && sudo systemctl reload nginx
sudo certbot --nginx -d tik.andam.uk --redirect
```

## Updating later

```bash
sudo bash /var/www/kurdtik/deploy/deploy.sh
```

## Troubleshooting

```bash
sudo journalctl -u kurdtik -n 100 --no-pager
```

## LIVE video (LiveKit)

Going LIVE needs two things:

1. **Host role** — an admin opens *Admin → Users → (user) → LIVE hosting → Grant hosting*.
   Administrator accounts cannot host.
2. **LiveKit** — the video server. Without it the room opens but `/api/public/v1/media/token` answers
   `503 media_not_configured_or_unavailable`, and the room never appears in discovery.

With LiveKit Cloud (or a self-hosted LiveKit), add to `/etc/kurdtik.env`:

```
LIVEKIT_URL=wss://<your-project>.livekit.cloud
LIVEKIT_API_KEY=<API key>
LIVEKIT_API_SECRET=<API secret>
```

In LiveKit → Settings → Webhooks add `https://tik.andam.uk/api/public/livekit/webhook` (signed with the
same API key). The webhook is what marks a room as broadcasting so viewers can find it. Then:

```bash
sudo systemctl restart kurdtik
```
