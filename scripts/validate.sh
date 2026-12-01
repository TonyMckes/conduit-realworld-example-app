#!/bin/bash
set -euo pipefail

for i in $(seq 1 20); do
  if curl -fsS http://127.0.0.1:3001/api/phase3-rollback-test >/dev/null; then
    echo "API is healthy"
    exit 0
  fi

  sleep 3
done

echo "API did not become healthy" >&2
exit 1