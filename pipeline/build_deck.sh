#!/usr/bin/env bash
# Build one NewsDeck edition and publish it.
#   ~/News-Bot/deck/build_deck.sh                 today's edition (KST), with pack art, pushed
#   ~/News-Bot/deck/build_deck.sh --date 2026-11-26 --no-push [--force]
# The site checkout lives in ~/newsdeck-site; pushing to main makes Vercel redeploy.
# Exit: 0 built (or nothing to commit), 2 no summaries for the edition, 3 inputs unchanged.
set -euo pipefail
export PATH="$HOME/.local/bin:/usr/local/bin:/usr/bin:/bin"

SITE="${SITE:-$HOME/newsdeck-site}"
REPO="${REPO:-Remmikim-bit/neural-news-tower}"
HERE="$(cd "$(dirname "$0")" && pwd)"
PUSH=1
ARGS=()
for a in "$@"; do
  if [ "$a" = "--no-push" ]; then PUSH=0; else ARGS+=("$a"); fi
done

# one build at a time
exec 9>"$HERE/.build.lock"
flock -n 9 || { echo "$(date '+%F %T') another build is running"; exit 0; }
echo "=== $(date '+%F %T KST') build ${ARGS[*]:-}"

if [ ! -d "$SITE/.git" ]; then
  gh repo clone "$REPO" "$SITE" -- --depth 20 -q
fi
git -C "$SITE" fetch -q origin main
git -C "$SITE" reset -q --hard origin/main   # the checkout is the bot's own; never edited by hand

set +e
docker run --rm --user "$(id -u):$(id -g)" \
  --env-file "$HOME/News-Bot/.env" \
  -v "$HOME/News-Bot/parsed_news:/news:ro" \
  -v "$SITE/public:/site" \
  -v "$HERE:/deck:ro" -w /deck \
  news-bot-news-bot python -u deck_builder.py "${ARGS[@]}"
rc=$?
set -e
if [ "$rc" -ne 0 ]; then
  echo "builder exited $rc"
  exit "$rc"
fi

cd "$SITE"
git add public/decks public/packs 2>/dev/null || true
if git diff --cached --quiet; then
  echo "no deck changes"
  exit 0
fi
git -c user.name="NewsDeck bot" -c user.email="newsdeck-bot@users.noreply.github.com" \
  commit -q -m "deck: $(TZ=Asia/Seoul date +%F) edition"
if [ "$PUSH" = 1 ]; then
  git push -q origin HEAD:main && echo "pushed"
else
  echo "committed locally, not pushed (--no-push)"
fi
