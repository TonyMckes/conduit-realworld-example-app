#!/bin/bash
set -e

sudo -u ubuntu -H pm2 stop conduit-api || true