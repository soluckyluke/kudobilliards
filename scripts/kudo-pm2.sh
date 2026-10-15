#!/usr/bin/env bash
set -euo pipefail
cd /home/kudo/apps/bicup
runtime=/home/kudo/.local/node-v24.15.0
if [ "$(id -un)" = kudo ]; then
  exec env HOME=/home/kudo PM2_HOME=/home/kudo/.pm2 PATH="$runtime/bin:/usr/local/bin:/usr/bin:/bin" "$runtime/bin/pm2" "$@"
fi
exec runuser -u kudo -- env -i HOME=/home/kudo USER=kudo LOGNAME=kudo PM2_HOME=/home/kudo/.pm2 PATH="$runtime/bin:/usr/local/bin:/usr/bin:/bin" "$runtime/bin/pm2" "$@"
