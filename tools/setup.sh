#!/usr/bin/env bash
# One-time: install clasp, sign in, and link this folder to an Apps Script project.
set -euo pipefail
cd "$(dirname "$0")/.."

command -v clasp >/dev/null || npm install -g @google/clasp
clasp login --status >/dev/null 2>&1 || clasp login

if [ -f .clasp.json ]; then echo ".clasp.json already exists — linked."; exit 0; fi

echo
echo "Link to your existing project? Paste its Script ID (Apps Script → Project Settings → IDs),"
read -r -p "or press Enter to create a new project: " SID
if [ -n "${SID}" ]; then
  sed "s/__SCRIPT_ID__/${SID}/" .clasp.json.tpl > .clasp.json
  echo "Linked to ${SID}."
else
  clasp create --type standalone --title "Meeting Assistant" --rootDir src
  # clasp create can overwrite the manifest; restore ours
  git checkout -- src/appsscript.json 2>/dev/null || true
fi
echo "Next: npm run push"
