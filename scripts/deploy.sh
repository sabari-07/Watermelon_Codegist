#!/usr/bin/env bash
# deploy.sh — builds frontend then deploys to Forge dev
# Reads credentials from config/.env

set -e

SCRIPT_DIR="$(cd "$(dirname "$0")" && pwd)"
ROOT="$SCRIPT_DIR/.."
ENV_FILE="$ROOT/config/.env"

if [ ! -f "$ENV_FILE" ]; then
  echo "ERROR: config/.env not found"
  exit 1
fi

# Load env vars
export $(grep -v '^#' "$ENV_FILE" | grep -v '^$' | xargs)

# Map Atlassian token to Forge token if needed
if [ -z "$FORGE_API_TOKEN" ] && [ -n "$ATLASSIAN_API_TOKEN" ]; then
  export FORGE_API_TOKEN="$ATLASSIAN_API_TOKEN"
fi

if [ -z "$FORGE_EMAIL" ] && [ -n "$ATLASSIAN_EMAIL" ]; then
  export FORGE_EMAIL="$ATLASSIAN_EMAIL"
fi

echo "→ Building frontend..."
cd "$ROOT/frontend"
npm install --silent
npm run build

echo "→ Deploying to Forge..."
cd "$ROOT"
npx forge deploy --no-verify

echo "✓ Done"
