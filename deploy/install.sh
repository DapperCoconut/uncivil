#!/bin/bash
# One-time (and repeatable) setup of the Uncivil server on a Linux box with systemd.
#   sudo git clone https://github.com/DapperCoconut/uncivil.git /opt/uncivil
#   sudo /opt/uncivil/deploy/install.sh
# Creates the 'uncivil' system user, installs dependencies, and installs and starts
# uncivil.service (the game) and uncivil-update.timer (auto-update from GitHub).
set -euo pipefail

main() {
  [ "$(id -u)" = 0 ] || { echo "Run with sudo"; exit 1; }
  local dir node
  dir="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
  node="$(command -v node || true)"
  [ -n "$node" ] || { echo "Node.js not found. Install it system-wide (e.g. from NodeSource)"; exit 1; }
  node="$(readlink -f "$node")"
  case "$node" in
    /home/*|/root/*) echo "Node is at $node. The service can't see home directories, so install Node system-wide (not via nvm)."; exit 1 ;;
  esac

  if ! id uncivil >/dev/null 2>&1; then
    useradd --system --no-create-home --shell /usr/sbin/nologin uncivil
    echo "Created user 'uncivil'"
  fi

  cd "$dir"
  npm ci --omit=dev --no-audit --no-fund
  chmod 755 deploy/update.sh deploy/install.sh

  for unit in uncivil.service uncivil-update.service uncivil-update.timer; do
    sed -e "s#@APP_DIR@#$dir#g" -e "s#@NODE@#$node#g" -e "s#@NODE_DIR@#$(dirname "$node")#g" \
      "deploy/$unit" > "/etc/systemd/system/$unit"
  done
  systemctl daemon-reload
  systemctl enable --now uncivil.service uncivil-update.timer
  echo "Installed. Game: systemctl status uncivil   Updates: journalctl -u uncivil-update"
  exit 0
}

main "$@"
