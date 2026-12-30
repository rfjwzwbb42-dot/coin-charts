#!/usr/bin/env bash
# One run: the data branch into ./d, the engine, one commit a day (the runs of a day replace each other, the days stay).
set -euo pipefail
SELF=$(readlink -f "$0"); cd "$(dirname "$SELF")/.."
git config user.name "card engine"; git config user.email "41898282+github-actions[bot]@users.noreply.github.com"
rm -rf d; git worktree prune
if git ls-remote --exit-code origin refs/heads/data >/dev/null; then git fetch -q --depth 1 origin data; git worktree add -q --detach d FETCH_HEAD; old=$(git -C d rev-parse HEAD)
else git worktree add -q --detach d; git -C d checkout -q --orphan data-new; git -C d rm -rfq .; old=""; fi
[ -f d/README.md ] || printf '# Practice cards\nMade every 15 minutes by engine/engine.js from public prices. On paper, not proven, no advice.\ncards.json = what the page shows, open.json = all open cards, all/ = every finished card by month.\n' > d/README.md
[ -z "$old" ] || SEEN=$(git -C d log -1 --format=%at); export SEEN=${SEEN:-}      # when the run before was published
export GITHUB_SHA=$(git rev-parse HEAD)      # the program that really runs (a booked run takes the newest one)
node engine/engine.js d
# finished days of the memory (today/) go packed into branch "tape": one new file each, never changed. A file leaves the data branch only when it has really arrived there
if [ -n "${GH_TOKEN:-}" ] && [ -d d/today ]; then for f in d/today/*; do [ -f "$f" ] || continue; n=$(basename "$f"); k=${n%-????-??-??.*}; t=${n#"$k"-}; t=${t%%.*}
  [ "$k" != candles15 ] && [ "$t" \> "$(date -u -d '20 minutes ago' +%F)" -o "$t" = "$(date -u -d '20 minutes ago' +%F)" ] && continue
  gzip -9nc "$f" > /tmp/z.gz; p="$k/${t%-*}/$n.gz"; printf '{"message":"%s %s","branch":"tape","content":"%s"}' "$k" "$t" "$(base64 -w0 /tmp/z.gz)" > /tmp/z.json
  gh api -X PUT "repos/$GITHUB_REPOSITORY/contents/$p" --input /tmp/z.json --silent 2>/dev/null || true
  [ "$(gh api "repos/$GITHUB_REPOSITORY/contents/$p?ref=tape" --jq .sha 2>/dev/null)" = "$(git hash-object /tmp/z.gz)" ] && rm "$f" && echo "sent: $p" || echo "NOT sent, tried again next time: $p"; done; fi
cd d; git add -A; day="cards $(date -u +%F)"
if git diff --cached --quiet; then echo "no change"
elif [ -z "$old" ]; then git commit -q -m "$day"; git push -q origin HEAD:refs/heads/data
elif [ "$(git log -1 --format=%s)" = "$day" ]; then git commit -q --amend -m "$day" --date=now; git push -q --force-with-lease=refs/heads/data:"$old" origin HEAD:refs/heads/data
else git commit -q -m "$day"; git push -q origin HEAD:refs/heads/data; fi
# the cards are out. Now the watch on open trades (watch.js), in peace; when it fails or takes longer than 75 seconds, nothing else changes. The second push keeps the time of the first one (author date = when the cards were published)
if [ -f ../engine/watch.js ]; then timeout 75 node ../engine/watch.js . || echo "watch: no full record this time"
  [ ! -f ../engine/moves.js ] || timeout 60 node ../engine/moves.js . || echo "moves: nothing written this time"
  [ ! -f ../engine/events.js ] || timeout 60 node ../engine/events.js . || echo "events: nothing written this time"; git add -A      # the fast moves of the market, and the events, for the page (alerts.json, events.json)
  if ! git diff --cached --quiet; then now=$(git rev-parse HEAD); git commit -q --amend --no-edit; git push -q --force-with-lease=refs/heads/data:"$now" origin HEAD:refs/heads/data || echo "watch: not pushed"; fi; fi
# GitHub sometimes starts us many minutes late. Then one more round in the same job: it waits for the end of the next quarter, and the runs are in step again at once
late=$(( $(date +%s) % 900 )); if [ -z "${AGAIN:-}" ] && [ "$late" -gt 240 ]; then echo "$late seconds after the quarter: once more"; AGAIN=1 exec bash "$SELF"; fi
