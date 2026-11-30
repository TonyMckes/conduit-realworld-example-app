#!/bin/bash
set -euo pipefail

APP_DIR="/opt/conduit/app"

sudo -u ubuntu -H bash -c "
  set -euo pipefail
  cd $APP_DIR
  pm2 startOrReload ecosystem.config.js --update-env
  pm2 save
"