#!/bin/bash
# scripts/fetch-env.sh - builds backend/.env from Secrets Manager.
# Never prints secrets.

set -euo pipefail

source /etc/conduit/conduit.env

APP_DIR=/opt/conduit/app

DB_SECRET_ID="conduit/${ENVIRONMENT}/db"
APP_SECRET_ID="conduit/${ENVIRONMENT}/app"

get_secret() {
  aws secretsmanager get-secret-value \
    --secret-id "$1" \
    --region "$AWS_REGION" \
    --query SecretString \
    --output text
}

DB_JSON=$(get_secret "$DB_SECRET_ID")
APP_JSON=$(get_secret "$APP_SECRET_ID")

umask 077

cat > "$APP_DIR/backend/.env" <<EOF
NODE_ENV=production
PORT=3001
JWT_KEY=$(echo "$APP_JSON" | jq -r .JWT_KEY)
PROD_DB_USERNAME=$(echo "$DB_JSON" | jq -r .username)
PROD_DB_PASSWORD=$(echo "$DB_JSON" | jq -r .password)
PROD_DB_NAME=$(echo "$DB_JSON" | jq -r .dbname)
PROD_DB_HOSTNAME=$(echo "$DB_JSON" | jq -r .host)
PROD_DB_DIALECT=postgres
EOF

chmod 600 "$APP_DIR/backend/.env"

unset DB_JSON APP_JSON

echo "backend/.env written successfully"
