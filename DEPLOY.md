# Deploying Uncivil

The client (the browser game) is hosted on GitHub Pages. The game server runs at home.

```
browser ──https──> <you>.github.io/Uncivil      (static files: client/ + shared/ + three.js)
        ──wss────> your home server /ws        (node server/server.js)
        ──https──> your home server /status    (player counts on the menu)
```

Local play hasn't changed: `npm start` and open http://localhost:3000. The server still serves the client itself.

## 1. Client on GitHub Pages

1. Push this repo to GitHub.
2. In the repo, open **Settings → Pages → Build and deployment → Source** and choose **GitHub Actions**.
3. Every push to `main` runs `.github/workflows/pages.yml`, which publishes the site to `https://<you>.github.io/<repo>/`.

## 2. Point the client at your server

Edit `client/js/config.js` and set `SERVER` to your server's public https address, then commit and push:

```js
export const SERVER = 'https://uncivil.example.com';
```

GitHub Pages is served over https, so browsers will refuse a plain `ws://` connection from it (mixed content).
Your home server **must** be reachable over **https / wss with a real certificate**. A bare IP and port won't work.

## 3. Server at home

On the Linux box:

```bash
git clone https://github.com/<you>/<repo>.git uncivil && cd uncivil
npm ci --omit=dev
PORT=3000 node server/server.js
```

Then give it a public https address. Pick one:

### Option A: Tailscale Funnel (easiest: no domain, no router changes)
```bash
curl -fsSL https://tailscale.com/install.sh | sh
sudo tailscale up
sudo tailscale funnel --bg 3000
```
It prints an address like `https://<machine>.<tailnet>.ts.net`. Put that in `config.js`.

### Option B: Cloudflare Tunnel (needs a domain on Cloudflare; no router changes)
Install `cloudflared` and create a tunnel that routes `uncivil.yourdomain.com` to `http://localhost:3000`.
WebSockets pass through by default.

### Option C: Port forward + Caddy (your own domain or a free DuckDNS name)
Forward ports 80 and 443 on your router to the box, point the DNS name at your home IP, and run Caddy:
```
uncivil.yourdomain.com {
    reverse_proxy localhost:3000
}
```
Caddy gets and renews the certificate itself, and proxies WebSockets automatically.

### Keep it running (systemd)
`/etc/systemd/system/uncivil.service`:
```ini
[Unit]
Description=Uncivil game server
After=network-online.target

[Service]
WorkingDirectory=/home/<user>/uncivil
ExecStart=/usr/bin/node server/server.js
Environment=PORT=3000
Restart=always
User=<user>

[Install]
WantedBy=multi-user.target
```
```bash
sudo systemctl daemon-reload && sudo systemctl enable --now uncivil
```
To update: `git pull && sudo systemctl restart uncivil`.

## Notes
- The client and server must be from the same commit. The protocol and `shared/` code are shared, so when you change the protocol, update the server when you push.
- The server still serves the full client too, so `https://<your server>/` also works as a way to play.
