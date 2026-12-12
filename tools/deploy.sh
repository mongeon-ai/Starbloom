#!/usr/bin/env bash
# Upload the committed HEAD to studiomoribond.com/starbloom/.
# - the uploaded copy gets a noindex meta (the repo doesn't), and
#   ?v=<commit> on every css/js link: the host caches js/css for 30 days,
#   so without it phones keep running the old game after an upload.
# - the live folder is backed up to ~/backups/ first (outside the web root).
# - /Starbloom/ (capital S) holds the shared relay: never touched here.
set -euo pipefail
cd "$(dirname "$0")/.."

[ -z "$(git status --porcelain -- . ':!skins-raw')" ] || { echo "Uncommitted changes: commit first."; exit 1; }
source ~/.config/moribond-deploy            # DEPLOY_TARGET=user@host
KEY=~/.ssh/pawsitions_deploy
REV=$(git rev-parse --short HEAD)
TMP=$(mktemp -d)
trap 'rm -rf "$TMP"' EXIT

git archive HEAD | tar -x -C "$TMP"
sed -i 's|<meta charset="utf-8">|&\n  <meta name="robots" content="noindex">|I' "$TMP/index.html"
sed -i -E "s#(src|href)=\"((css|js)/[^\"?]+)\"#\1=\"\2?v=$REV\"#g" "$TMP/index.html"
# pictures and music: a fingerprint per file (its git blob id), so only a changed one is fetched again
git ls-files -s skins | awk '{ sub(/^skins\//, "", $4); printf "%s\"%s\":\"%s\"", (n++ ? "," : "window.SKINV={"), $4, substr($2, 1, 8) } END { print "};" }' > "$TMP/skins/v.js"
sed -i "s|<script src=\"js/themes.js|<script src=\"skins/v.js?v=$REV\"></script>\n&|" "$TMP/index.html"
grep -q 'skins/v.js' "$TMP/index.html" || { echo "picture versions not added"; exit 1; }
grep -q 'noindex' "$TMP/index.html" || { echo "noindex not added"; exit 1; }
grep -q "js/app.js?v=$REV" "$TMP/index.html" || { echo "version stamp not added"; exit 1; }

TS=$(date +%Y-%m-%d-%H%M%S)
ssh -i "$KEY" "$DEPLOY_TARGET" "mkdir -p ~/backups && cp -a ~/studiomoribond.com/starbloom ~/backups/starbloom-$TS"
tar -C "$TMP" --exclude=./tools --exclude=./short --exclude=./.gitignore -cf - . \
  | ssh -i "$KEY" "$DEPLOY_TARGET" "tar -xf - -C ~/studiomoribond.com/starbloom"
for d in "$TMP"/short/*/; do
  id=$(basename "$d")
  tar -C "$TMP/short" -cf - "$id" | ssh -i "$KEY" "$DEPLOY_TARGET" "tar -xf - -C ~/studiomoribond.com"
done
echo "Deployed $REV (backup ~/backups/starbloom-$TS)"
