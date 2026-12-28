#!/bin/bash
# Waits until the API and the website both run this commit, or a newer one. Needs API, WEB, GH_REPO and GH_TOKEN.
set -uo pipefail
want=$1
reached() { [ -n "$1" ] && case "$(gh api "repos/$GH_REPO/compare/$want...$1" --jq .status 2>/dev/null)" in identical|ahead) return 0;; *) return 1;; esac; }
# Vercel skips a release that changes nothing for the website. The older website is then the right one.
same_web() { [ -n "$1" ] && files=$(gh api "repos/$GH_REPO/compare/$1...$want" --jq '.status, (.files | length), .files[].filename' 2>/dev/null) && [ "$(sed -n 1p <<< "$files")" = ahead ] && [ "$(sed -n 2p <<< "$files")" -lt 300 ] && ! sed 1,2d <<< "$files" | grep -qE '^(apps/web/|packages/|[^/]+$)'; }
for _ in $(seq 60); do
  api=$(curl -sS --max-time 60 "$API/health/ready" 2>/dev/null | sed -n 's/.*"version":"\([0-9a-f]*\)".*/\1/p')
  web=$(curl -sSI --max-time 30 "$WEB/" 2>/dev/null | tr -d '\r' | sed -n 's/^x-version: //Ip')
  echo "API ${api:-unknown}, website ${web:-unknown}, wanted ${want:0:7}"
  reached "$api" && { reached "$web" || same_web "$web"; } && exit 0
  sleep 15
done
echo "The test site did not reach this release."; exit 1
