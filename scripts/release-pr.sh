#!/usr/bin/env bash
# Copies the current commit into caretalent-mvp on a branch and opens a pull request to its main.
# Run by .github/workflows/release-pr.yml. If that pull request is already open, it's updated.
set -euo pipefail
cd "$(dirname "$0")/.."
SRC="$PWD"
TARGET=LoayMoh99IU/caretalent-mvp
TARGET_URL="${TARGET_URL:-https://github.com/$TARGET.git}"
BRANCH=release/from-prototype
SHA="$(git rev-parse HEAD)"
SHORT="$(git rev-parse --short HEAD)"
WORK="$(mktemp -d)"
trap 'rm -rf "$WORK"' EXIT

git clone -q "$TARGET_URL" "$WORK/mvp"
cd "$WORK/mvp"
git config user.name "github-actions[bot]"
git config user.email "41898282+github-actions[bot]@users.noreply.github.com"

# A brand-new repo has no main, and a pull request needs one to merge into.
if ! git rev-parse -q --verify origin/main >/dev/null; then
  git checkout -q --orphan main
  echo "# caretalent-mvp" > README.md
  git add README.md
  git commit -q -m "Start the repo"
  git push -q origin main
fi

# Start from the live code, then replace every file with this commit's.
git checkout -q -B "$BRANCH" origin/main
git rm -rq --ignore-unmatch .
git -C "$SRC" archive "$SHA" | tar -x
rm -rf .github
mkdir -p .github/workflows
git -C "$SRC" show "$SHA:.github/mvp/deploy.yml" > .github/workflows/deploy.yml
git add -A
if git diff --cached --quiet; then
  echo "caretalent-mvp already matches $SHORT; nothing to release."
  exit 0
fi
git commit -q -m "Release caretalent-prototype@$SHORT"
git push -q --force origin "$BRANCH"

TITLE="Release caretalent-prototype@$SHORT"
BODY="Brings the live site up to https://github.com/LoayMoh99IU/caretalent-prototype/commit/$SHA

Merging this publishes it to https://prototype.caretalentai.com. New merges in caretalent-prototype update this pull request until it's merged."
PR="$(gh pr list --repo "$TARGET" --head "$BRANCH" --base main --state open --json number --jq '.[0].number // empty')"
if [ -n "$PR" ]; then
  gh api -X PATCH "repos/$TARGET/pulls/$PR" -f title="$TITLE" -f body="$BODY" --jq .html_url
else
  gh pr create --repo "$TARGET" --head "$BRANCH" --base main --title "$TITLE" --body "$BODY"
fi
