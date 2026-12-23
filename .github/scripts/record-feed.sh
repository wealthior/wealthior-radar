#!/usr/bin/env bash
# Commit one file as feed.json on the data branch without checking it out.
# The branch holds nothing else, so its history is the history of the feed.
set -euo pipefail

feed=${1:?usage: record-feed.sh <path to feed.json>}
remote=${REMOTE:-origin}

export GIT_AUTHOR_NAME='github-actions[bot]'
export GIT_AUTHOR_EMAIL='41898282+github-actions[bot]@users.noreply.github.com'
export GIT_COMMITTER_NAME=$GIT_AUTHOR_NAME
export GIT_COMMITTER_EMAIL=$GIT_AUTHOR_EMAIL

blob=$(git hash-object -w "$feed")
tree=$(printf '100644 blob %s\tfeed.json\n' "$blob" | git mktree)
parent=$(git rev-parse --quiet --verify "refs/remotes/$remote/data" || true)

if [ -n "$parent" ] && [ "$(git rev-parse "$parent^{tree}")" = "$tree" ]; then
  echo "Feed unchanged. Nothing to record."
  exit 0
fi

commit=$(git commit-tree "$tree" ${parent:+-p "$parent"} -m "Record observation")

# A plain push: if another run recorded first, this one fails instead of overwriting it.
if [ -n "${GH_TOKEN:-}" ]; then
  git -c credential.helper= -c 'credential.helper=!gh auth git-credential' \
    push "$remote" "$commit:refs/heads/data"
else
  git push "$remote" "$commit:refs/heads/data"
fi
