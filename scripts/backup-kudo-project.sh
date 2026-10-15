#!/usr/bin/env bash
set -euo pipefail
umask 077

project=/home/kudo/apps/bicup
runtime=/home/kudo/.local/node-v24.15.0
export PATH="$runtime/bin:/usr/local/bin:/usr/bin:/bin"
destination="${1:-/home/kudo/backups/bicup/$(date -u +%Y%m%dT%H%M%SZ)}"
mkdir -p "$(dirname "$destination")"
mkdir "$destination"
cd "$project"
node scripts/backup-postgres.js "$destination/database.dump"
node scripts/database-status.js > "$destination/database-status.json"
tar -czf "$destination/project.tar.gz" --exclude='./node_modules' --exclude='./.next' --exclude='./backup' --exclude='./output' --exclude='./.git' -C "$project" .
tar -czf "$destination/runtime.tar.gz" -C /home/kudo .local/node-v24.15.0
cp "$project/scripts/pm2-kudo.service" "$destination/pm2-kudo.service"
cp /home/kudo/domains/bicup.kudo.net.vn/public_html/.htaccess "$destination/domain.htaccess"
sha256sum "$destination/database.dump" "$destination/project.tar.gz" "$destination/runtime.tar.gz" > "$destination/SHA256SUMS"
printf 'Backup complete: %s\n' "$destination"
