#!/usr/bin/env bash
set -euo pipefail
umask 077

old=/home/thanhhieu/domains/beta.thanhhieu.com.vn/kudo-releases/20261013-pg-final
project=/home/kudo/apps/bicup
backup=/root/kudo-online-backups/move-kudo-20261015
staging=/tmp/kudo-move-20261015

test ! -e "$project"
test ! -e /home/kudo/.local/node-v24.15.0
test ! -e /etc/systemd/system/pm2-kudo.service
mkdir -m 700 "$backup"
cd "$old"
node scripts/backup-postgres.js "$backup/database-before.dump"
node scripts/database-status.js > "$backup/database-before.json"
tar -czf "$backup/project-before.tar.gz" --exclude='./node_modules' --exclude='./.next' --exclude='./backup' --exclude='./output' --exclude='./.git' -C "$old" .
cp /home/kudo/domains/bicup.kudo.net.vn/public_html/.htaccess "$backup/domain-before.htaccess"
pm2 jlist | node -e 'let data="";process.stdin.on("data",chunk=>data+=chunk);process.stdin.on("end",()=>{const fs=require("fs"),p=JSON.parse(data).find(p=>p.name==="kudo-beta");if(!p)throw Error("Process missing");const e=p.pm2_env;fs.writeFileSync(process.argv[1],JSON.stringify({apps:[{name:p.name,script:e.pm_exec_path,args:e.args,cwd:e.pm_cwd,env:e.env}]},null,2),{mode:0o600});});' "$backup/rollback.config.json"

install -d -o kudo -g kudo -m 750 /home/kudo/apps "$project" /home/kudo/.local /home/kudo/backups
rsync -a --exclude='/.next' --exclude='/public/uploads' --exclude='/backup' --exclude='/output' --exclude='/.git' --exclude='/ecosystem.release.json' "$old/" "$project/"
mkdir -p "$project/public/uploads"
cp -a "$old/public/uploads/." "$project/public/uploads/"
cp -a /root/.nvm/versions/node/v24.15.0 /home/kudo/.local/node-v24.15.0
install -m 644 "$staging/bicup.ecosystem.cjs" "$project/ecosystem.config.cjs"
install -m 644 "$staging/pm2-kudo.service" "$project/scripts/pm2-kudo.service"
install -m 750 "$staging/backup-kudo-project.sh" "$project/scripts/backup-kudo-project.sh"
chown -R kudo:kudo "$project" /home/kudo/.local/node-v24.15.0
chmod 600 "$project/.env.local"
chmod 700 /home/kudo/backups
runuser -u kudo -- env HOME=/home/kudo PATH=/home/kudo/.local/node-v24.15.0/bin:/usr/local/bin:/usr/bin:/bin NODE_ENV=production NODE_OPTIONS=--max-old-space-size=1024 bash -c 'cd /home/kudo/apps/bicup && npm run build'
printf 'User-owned build ready: %s\n' "$project"
