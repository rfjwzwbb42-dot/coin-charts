#!/usr/bin/env bash
# One run: the data branch into ./d, the engine, one commit a day (the runs of a day replace each other, the days stay).
set -euo pipefail
cd "$(dirname "$0")/.."
git config user.name "card engine"; git config user.email "41898282+github-actions[bot]@users.noreply.github.com"
rm -rf d; git worktree prune
if git ls-remote --exit-code origin refs/heads/data >/dev/null; then git fetch -q --depth 1 origin data; git worktree add -q --detach d FETCH_HEAD; old=$(git -C d rev-parse HEAD)
else git worktree add -q --detach d; git -C d checkout -q --orphan data-new; git -C d rm -rfq .; old=""; fi
[ -f d/README.md ] || printf '# Practice cards\nMade every 15 minutes by engine/engine.js from public prices. On paper, not proven, no advice.\ncards.json = what the page shows, open.json = all open cards, all/ = every finished card by month.\n' > d/README.md
[ -z "$old" ] || SEEN=$(git -C d log -1 --format=%ct); export SEEN=${SEEN:-}      # when the run before was published
node engine/engine.js d
cd d; git add -A; if git diff --cached --quiet; then echo "no change"; exit 0; fi
day="cards $(date -u +%F)"
if [ -z "$old" ]; then git commit -q -m "$day"; git push -q origin HEAD:refs/heads/data
elif [ "$(git log -1 --format=%s)" = "$day" ]; then git commit -q --amend -m "$day" --date=now; git push -q --force-with-lease=refs/heads/data:"$old" origin HEAD:refs/heads/data
else git commit -q -m "$day"; git push -q origin HEAD:refs/heads/data; fi
