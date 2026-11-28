#!/usr/bin/env bash
# Build one NewsDeck edition and publish it.
#   ~/News-Bot/deck/build_deck.sh                 today's edition (KST), with pack art, pushed
#   ~/News-Bot/deck/build_deck.sh --date 2026-11-26 --no-push
# The site checkout lives in ~/newsdeck-site; pushing to main makes Vercel redeploy.
set -euo pipefail

SITE="${SITE:-$HOME/newsdeck-site}"
REPO="${REPO:-Remmikim-bit/neural-news-tower}"
HERE="$(cd "$(dirname "$0")" && pwd)"
PUSH=1
ARGS=()
for a in "$@"; do
  if [ "$a" = "--no-push" ]; then PUSH=0; else ARGS+=("$a"); fi
done

if [ ! -d "$SITE/.git" ]; then
  "$HOME/.local/bin/gh" repo clone "$REPO" "$SITE" -- --depth 20 -q
fi
git -C "$SITE" pull -q --rebase

docker run --rm --user "$(id -u):$(id -g)" \
  --env-file "$HOME/News-Bot/.env" \
  -v "$HOME/News-Bot/parsed_news:/news:ro" \
  -v "$SITE/public:/site" \
  -v "$HERE:/deck:ro" -w /deck \
  news-bot-news-bot python -u deck_builder.py "${ARGS[@]}"

cd "$SITE"
git add public/decks public/packs 2>/dev/null || true
if git diff --cached --quiet; then
  echo "no deck changes"
  exit 0
fi
git -c user.name="NewsDeck bot" -c user.email="newsdeck-bot@users.noreply.github.com" \
  commit -q -m "deck: $(date +%F) edition"
if [ "$PUSH" = 1 ]; then
  git push -q && echo "pushed"
else
  echo "committed locally, not pushed (--no-push)"
fi
