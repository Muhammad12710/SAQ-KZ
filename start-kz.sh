#!/bin/sh
set -eu
cd "$(dirname "$0")"
domain=${1:-saqintel.kz}
case "$domain" in
  -*|.*|*..*|*[!a-z0-9.-]*) echo 'Invalid DNS label'; exit 2;;
  *.kz) ;;
  *) echo 'Expected a .kz domain'; exit 2;;
esac
if [ -f .env ]; then
  grep -Fqx "SAQ_DOMAIN=$domain" .env || { echo 'Different domain in .env. Check the existing installation.'; exit 2; }
fi
if ! getent ahosts "$domain" >/dev/null; then
  echo 'No DNS record. Configure DNS before enabling HTTPS.'; exit 2
fi
if [ "${SAQ_DOMAIN_CONFIRMED:-}" != "$domain" ]; then
  echo "Confirm ownership and DNS with SAQ_DOMAIN_CONFIRMED=$domain"; exit 2
fi
export SAQ_DOMAIN="$domain"
docker compose -f compose.yaml -f compose.kz.yaml config --quiet
if [ ! -f .env ]; then
  umask 077
  printf 'SAQ_DOMAIN=%s\nCOMPOSE_FILE=compose.yaml:compose.kz.yaml\n' "$domain" > .env
else
  grep -Fqx 'COMPOSE_FILE=compose.yaml:compose.kz.yaml' .env || { echo 'Use a dedicated, clean public installation.'; exit 2; }
fi
docker compose -f compose.yaml -f compose.kz.yaml up -d --build
echo "https://$domain/healthz"
