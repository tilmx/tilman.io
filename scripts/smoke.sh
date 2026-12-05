#!/usr/bin/env bash
# Checks the main pages of a running site: smoke.sh <base-url>
set -u
base="${1%/}"
fail=0
expect() {
  local path="$1" want="$2" got
  got=$(curl -s -L -o /dev/null -w '%{http_code}' --max-time 20 "$base$path")
  if [ "$got" = "$want" ]; then echo "ok   $path $got"; else echo "FAIL $path $got (expected $want)"; fail=1; fi
}
music=$(curl -s -L --max-time 20 "$base/music/")
# Releases are linked relative to /music/ (href="./name")
release=$(grep -o 'href="\./[^"/]\+"' <<<"$music" | head -1 | cut -d'"' -f2 | sed 's|^\./|/music/|')
[ -n "$release" ] || { echo "FAIL /music/ links no release"; fail=1; }
curl -s -L --max-time 20 "$base/" | grep -q "<title>" || { echo "FAIL / has no title"; fail=1; }
expect / 200
expect /music/ 200
expect "${release:-/music/missing}" 200
expect /legal/privacy-policy/ 200
expect /legal/sites-notice/ 200
exit $fail
