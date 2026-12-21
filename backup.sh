#!/bin/sh
set -eu
umask 077
cd "$(dirname "$0")"
mkdir -p backups
f="saq-$(date -u +%Y%m%dT%H%M%SZ).sqlite"
docker compose exec -T saq python app.py backup "/tmp/$f"
docker compose cp "saq:/tmp/$f" "backups/$f"
docker compose exec -T saq rm "/tmp/$f"
chmod 600 "backups/$f"
echo "backups/$f"
