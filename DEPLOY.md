# Developing and deploying Uncivil

```
browser ──https──> dappercoconut.github.io/uncivil   (GitHub Pages: client/ + shared/ + three.js)
        ──wss────> uncivil.<your domain>/ws          (Cloudflare tunnel → home server, port 3000)
        ──https──> uncivil.<your domain>/status      (player counts on the menu)
```

## Local development

Nothing about local work depends on GitHub Pages or the home server:

```bash
npm install
npm run dev        # server on http://localhost:3000, restarts when server/ or shared/ files change
```

Open http://localhost:3000. The local server serves the client too, and the client connects back to
whatever host served it, so local play never touches production. Client files aren't cached, so after
editing `client/` just reload the page. `npm run check` is the fast syntax and import check, and `npm test`
runs the full suite.

`client/js/config.js` sets the production server address (`PAGES_SERVER`). The client only uses it when the page
comes from `*.github.io`.

## Shipping a change

`git push` to `main`. Then:
- **Client:** the GitHub Action (`.github/workflows/pages.yml`) republishes the Pages site, in about a minute.
- **Server:** the home server checks GitHub every 2 minutes. If `main` changed and `npm run check` passes,
  it pulls the change and restarts the game. A push that fails the check is skipped and the old version keeps
  running.

A restart drops everyone in a match, because game state lives in memory. Push when nobody's playing if that matters.

## One-time setup

### GitHub Pages
In the repo: **Settings → Pages → Build and deployment → Source: GitHub Actions** (the repo must be public on a
free account). Then re-run the "Deploy client to GitHub Pages" workflow from the **Actions** tab once.

### Home server
Install Node.js 18 or newer **system-wide** (NodeSource or your distro's package, not nvm), plus git. Then:

```bash
sudo git clone https://github.com/DapperCoconut/uncivil.git /opt/uncivil
sudo /opt/uncivil/deploy/install.sh
```

`install.sh` creates a locked-down `uncivil` system user, installs dependencies, and starts two systemd units:
- `uncivil.service`: the game, as `uncivil`, listening on `127.0.0.1:3000` only, with read-only access to the code
- `uncivil-update.timer`: runs `deploy/update.sh` as root every 2 minutes to pull from GitHub

It's safe to re-run. `update.sh` re-runs it on its own whenever files in `deploy/` change.

### Cloudflare tunnel
Add a public hostname to your existing tunnel:
- **Dashboard-managed tunnel:** Zero Trust → Networks → Tunnels → your tunnel → Public Hostname → Add:
  subdomain `uncivil`, your domain, service `HTTP` → `localhost:3000`.
- **`config.yml` tunnel:** add this above the catch-all rule, then run
  `cloudflared tunnel route dns <tunnel> uncivil.<your domain>` and restart cloudflared:
  ```yaml
  - hostname: uncivil.<your domain>
    service: http://localhost:3000
  ```

Check it: `https://uncivil.<your domain>/status` should return JSON. Then set `PAGES_SERVER` in
`client/js/config.js` to `https://uncivil.<your domain>` and push.

(If cloudflared runs in Docker rather than on the host, `127.0.0.1` isn't reachable from it. Change
`HOST=127.0.0.1` in `deploy/uncivil.service` to `HOST=0.0.0.0` and firewall port 3000.)

## Day-to-day on the server

```bash
systemctl status uncivil                  # is the game running?
journalctl -u uncivil -f                  # game logs
journalctl -u uncivil-update              # what the auto-updater did
sudo systemctl start uncivil-update       # update right now instead of waiting
sudo systemctl stop uncivil-update.timer  # pause auto-updates
```

Don't edit files in `/opt/uncivil` by hand. The updater does `git reset --hard` and throws those edits away.
Make the change locally and push it.
