#!/bin/bash
set -euo pipefail

APP_DIR="/opt/conduit/app"

# CodeDeploy copies files as root; restore ownership to ubuntu.
chown -R ubuntu:ubuntu "$APP_DIR"

# Run application commands as ubuntu.
sudo -u ubuntu -H bash -c "
  set -euo pipefail
  cd $APP_DIR
  npm ci -w backend
  bash scripts/fetch-env.sh
  NODE_ENV=production npm run sqlz -- db:migrate
"