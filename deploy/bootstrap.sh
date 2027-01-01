#!/usr/bin/env bash
# deploy/bootstrap.sh — the operator-facing wrapper installed at
# /opt/apps/brick9/deploy.sh on the VPS.
#
# Responsibilities:
#   1. Ensure the repo is cloned at /opt/apps/brick9/repo.
#   2. git fetch + reset --hard to the target branch HEAD.
#   3. exec the real deploy.sh committed in the repo at deploy/deploy.sh.
#
# Everything else (container build/restart, DB provisioning, healthcheck,
# pruning) lives in the repo. Edit files under deploy/ in git, push, then
# run this script. Installing it once is described in deploy/README.md.

set -euo pipefail

PROJECT_DIR="/opt/apps/brick9"
REPO_DIR="$PROJECT_DIR/repo"
# https works while the repo is public. Once it is private, see "Private repo" in deploy/README.md.
REPO_URL="${REPO_URL:-https://github.com/s2202r/brick9.git}"
BRANCH="${BRANCH:-claude/happy-pascal-r01b86}"

cd "$PROJECT_DIR"

if [[ ! -d "$REPO_DIR/.git" ]]; then
  echo "▶ First run — cloning $REPO_URL ($BRANCH)..."
  rm -rf "$REPO_DIR"
  git clone --depth 20 -b "$BRANCH" "$REPO_URL" "$REPO_DIR"
else
  echo "▶ Fetching latest $BRANCH..."
  git -C "$REPO_DIR" fetch origin "$BRANCH"
  git -C "$REPO_DIR" reset --hard "origin/$BRANCH"
fi

REAL_DEPLOY="$REPO_DIR/deploy/deploy.sh"
if [[ ! -x "$REAL_DEPLOY" ]]; then
  chmod +x "$REAL_DEPLOY"
fi

exec "$REAL_DEPLOY" "$@"
