#!/usr/bin/env bash
# Builds the two test sites (local stand-in DB, and offline for L14), serves them, runs loops.mjs.
#   bash tests/loops/run.sh            (from the project folder)
# Builds go to tests/loops/.builds/{local,offline}/out; the project's own out/ ends up as the local build.
set -euo pipefail
cd "$(dirname "$0")/../.."
BP=/caretalent-prototype
B=tests/loops/.builds
for mode in offline local; do
  NEXT_PUBLIC_PROTO_DB=$mode NEXT_PUBLIC_BASE_PATH=$BP NEXT_TELEMETRY_DISABLED=1 npm run build >/tmp/ct-build-$mode.log 2>&1 \
    || { echo "build ($mode) failed, see /tmp/ct-build-$mode.log"; exit 2; }
  rm -rf "$B/$mode"; mkdir -p "$B/$mode"; cp -r out "$B/$mode/out"
done
(cd "$B/local" && PORT=4310 NEXT_PUBLIC_BASE_PATH=$BP exec node ../../serve.mjs >/tmp/ct-serve-local.log 2>&1) & S1=$!
(cd "$B/offline" && PORT=4311 NEXT_PUBLIC_BASE_PATH=$BP exec node ../../serve.mjs >/tmp/ct-serve-offline.log 2>&1) & S2=$!
trap 'kill $S1 $S2 2>/dev/null || true' EXIT
sleep 1
BASE_URL=http://localhost:4310$BP/ OFFLINE_BASE_URL=http://localhost:4311$BP/ node tests/loops/loops.mjs
