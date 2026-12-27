#!/bin/bash
# Waits until the API and the website both run this commit, or a newer one. Needs API, WEB, GH_REPO and GH_TOKEN.
set -uo pipefail
want=$1
reached() { [ -n "$1" ] && case "$(gh api "repos/$GH_REPO/compare/$want...$1" --jq .status 2>/dev/null)" in identical|ahead) return 0;; *) return 1;; esac; }
for _ in $(seq 60); do
  api=$(curl -sS --max-time 60 "$API/health/ready" 2>/dev/null | sed -n 's/.*"version":"\([0-9a-f]*\)".*/\1/p')
  web=$(curl -sSI --max-time 30 "$WEB/" 2>/dev/null | tr -d '\r' | sed -n 's/^x-version: //Ip')
  echo "API ${api:-unknown}, website ${web:-unknown}, wanted ${want:0:7}"
  reached "$api" && reached "$web" && exit 0
  sleep 15
done
echo "The test site did not reach this release."; exit 1
