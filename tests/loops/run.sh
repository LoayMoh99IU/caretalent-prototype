#!/usr/bin/env bash
# Builds what gets published (scripts/build-site.sh: the nurse site, with the team's copy under /team)
# twice, with the stand-in DB and offline for L14, serves both and runs loops.mjs.
#   bash tests/loops/run.sh            (from the project folder)
# Builds go to tests/loops/.builds/{local,offline}/out; the project's own out/ ends up as the local build.
set -euo pipefail
cd "$(dirname "$0")/../.."
BP=/caretalent-prototype
B=tests/loops/.builds
for mode in offline local; do # one after the other: they share .next
  NEXT_PUBLIC_PROTO_DB=$mode NEXT_PUBLIC_BASE_PATH=$BP NEXT_TELEMETRY_DISABLED=1 bash scripts/build-site.sh >/tmp/ct-build-$mode.log 2>&1 \
    || { echo "build ($mode) failed, see /tmp/ct-build-$mode.log"; exit 2; }
  rm -rf "$B/$mode"; mkdir -p "$B/$mode"; cp -r out "$B/$mode/out"
done
(cd "$B/local" && PORT=4310 NEXT_PUBLIC_BASE_PATH=$BP exec node ../../serve.mjs >/tmp/ct-serve-local.log 2>&1) & S1=$!
(cd "$B/offline" && PORT=4311 NEXT_PUBLIC_BASE_PATH=$BP exec node ../../serve.mjs >/tmp/ct-serve-offline.log 2>&1) & S2=$!
trap 'kill $S1 $S2 2>/dev/null || true' EXIT
sleep 1
kill -0 $S1 2>/dev/null && kill -0 $S2 2>/dev/null || { echo "port 4310 or 4311 is taken, so another build would be tested; see /tmp/ct-serve-*.log"; exit 2; }
NURSE_URL=http://localhost:4310$BP/ BASE_URL=http://localhost:4310$BP/team/ \
OFFLINE_NURSE_URL=http://localhost:4311$BP/ OFFLINE_BASE_URL=http://localhost:4311$BP/team/ \
NURSE_OUT=$B/local/out node tests/loops/loops.mjs
