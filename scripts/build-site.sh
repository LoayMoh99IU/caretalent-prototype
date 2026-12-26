#!/usr/bin/env bash
# Builds the whole site into out/, the way it's published:
#   out/       the nurse site: role pages, apply, status. No recruiter pages in it.
#   out/team/  the full prototype for the team: start page, nurse view, recruiter view, /v1.
# NEXT_PUBLIC_BASE_PATH is the path the nurse site is served at (empty for a domain root).
set -euo pipefail
cd "$(dirname "$0")/.."
BP="${NEXT_PUBLIC_BASE_PATH:-}"
TMP=.site
rm -rf "$TMP"; mkdir -p "$TMP"

NEXT_PUBLIC_AUDIENCE=nurse NEXT_PUBLIC_BASE_PATH="$BP" npx next build
rm -f out/standalone.html # the earlier employer prototype, copied from public/
mv out "$TMP/nurse"

NEXT_PUBLIC_AUDIENCE= NEXT_PUBLIC_BASE_PATH="$BP/team" NEXT_PUBLIC_NURSE_SITE="$BP" npx next build
mv out "$TMP/team"

if [ -e "$TMP/nurse/recruiter.html" ] || [ -e "$TMP/nurse/recruiter" ] || [ -e "$TMP/nurse/v1.html" ]; then
  echo "recruiter pages ended up in the nurse site" >&2; exit 1
fi
mv "$TMP/nurse" out; mv "$TMP/team" out/team; rmdir "$TMP"
