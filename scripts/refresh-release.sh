#!/usr/bin/env bash
# بيحدّث data/release.json من آخر إصدار منشور على GitHub.
# الاستخدام: ./scripts/refresh-release.sh
set -euo pipefail

repo="aiuserproo/cpc-pos-releases"
here="$(cd "$(dirname "$0")" && pwd)"
out="$here/../data/release.json"
tmp="$(mktemp)"
trap 'rm -f "$tmp"' EXIT

curl -fsSL -H 'Accept: application/vnd.github+json' \
  -H 'User-Agent: zyoot-pos-site-snapshot' \
  "https://api.github.com/repos/$repo/releases/latest" -o "$tmp"

jq --arg now "$(date -u +%Y-%m-%dT%H:%M:%SZ)" '
  ([.assets[] | select(.name | test("setup\\.exe$"))][0]) as $setup
  | ([.assets[] | select(.name | test("\\.msi$"))][0]) as $msi
  | if ($setup == null) then error("مفيش ملف setup.exe في آخر إصدار") else . end
  | {
      generated_at: $now,
      version: (.tag_name | ltrimstr("v")),
      url: $setup.browser_download_url,
      size: $setup.size,
      msi: ($msi.browser_download_url // null),
      msiSize: ($msi.size // null),
      notes: (.body // ""),
      published: .published_at
    }
' "$tmp" > "$out"

echo "اتحدث: $(jq -r '.version' "$out")"
