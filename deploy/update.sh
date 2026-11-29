#!/bin/bash
# Pull the latest main. Restart the game server only if something changed and the static check passes.
# Runs as root from uncivil-update.service. Run it by hand with: sudo systemctl start uncivil-update
#
# Everything runs inside main() so bash has read the whole script before git rewrites this file.
set -euo pipefail

main() {
  local dir
  dir="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
  cd "$dir"

  git fetch --quiet origin main
  local old new
  old=$(git rev-parse HEAD)
  new=$(git rev-parse origin/main)
  [ "$old" = "$new" ] && exit 0

  echo "Updating ${old:0:7} -> ${new:0:7}"
  git reset --hard --quiet "$new"

  # Fast static check (syntax + imports). A broken push leaves the running server alone.
  if ! node tests/check.mjs; then
    echo "Check failed; staying on ${old:0:7}"
    git reset --hard --quiet "$old"
    exit 1
  fi

  if ! git diff --quiet "$old" "$new" -- deploy/; then
    # The service files or scripts changed: reinstall them (this also runs npm ci)
    "$dir/deploy/install.sh"
  elif ! git diff --quiet "$old" "$new" -- package.json package-lock.json; then
    npm ci --omit=dev --no-audit --no-fund
  fi

  # Restarting drops everyone in a match (game state lives in memory)
  systemctl restart uncivil
  echo "Now running ${new:0:7}"
  exit 0
}

main "$@"
