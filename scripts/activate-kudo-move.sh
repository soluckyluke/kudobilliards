#!/usr/bin/env bash
set -euo pipefail
project=/home/kudo/apps/bicup
manage="$project/scripts/kudo-pm2.sh"

healthy() {
  for attempt in $(seq 1 20); do
    if curl -fsS --max-time 2 http://127.0.0.1:3005/ -o /dev/null; then return 0; fi
    sleep 1
  done
  return 1
}

rollback() {
  systemctl disable --now pm2-kudo.service || true
  "$manage" delete bicup || true
  pm2 restart kudo-beta --update-env
  pm2 save
}

install -m 644 "$project/scripts/pm2-kudo.service" /etc/systemd/system/pm2-kudo.service
systemd-analyze verify /etc/systemd/system/pm2-kudo.service
systemctl daemon-reload
"$manage" delete bicup-staging
pm2 stop kudo-beta
if ! "$manage" start "$project/ecosystem.config.cjs"; then rollback; exit 1; fi
if ! healthy; then rollback; exit 1; fi
"$manage" save
"$manage" kill
if ! systemctl enable --now pm2-kudo.service; then rollback; exit 1; fi
if ! healthy; then rollback; exit 1; fi
pm2 delete kudo-beta
pm2 save
systemctl is-active pm2-kudo.service
printf 'BiCup now runs under user kudo with systemd startup.\n'
