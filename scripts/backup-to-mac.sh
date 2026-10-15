#!/usr/bin/env bash
# Kéo backup production (database + code online) và chụp code local về máy Mac.
# Chạy trên Mac:   bash scripts/backup-to-mac.sh
# Chạy từ Cowork:  PROJECT=$HOME/mnt/kudobilliards DEST=$HOME/mnt/KudoBilliards_Backups KEYDIR=$HOME/mnt/claude-ssh bash scripts/backup-to-mac.sh
# Không xóa gì trên VPS. Giữ KEEP bản mới nhất ở máy Mac (mặc định 15).
set -euo pipefail
PROJECT="${PROJECT:-/Users/soluckyluke/Appsbox/Antigravityprojects/kudobilliards}"
DEST="${DEST:-/Users/soluckyluke/Appsbox/Antigravityprojects/KudoBilliards_Backups}"
KEYDIR="${KEYDIR:-/Users/soluckyluke/Appsbox/claude-ssh}"
KEEP="${KEEP:-15}"
TS=$(date -u +%Y%m%dT%H%M%SZ)
R=kudo@103.237.144.234
SSH="ssh -i $KEYDIR/kudo_bicup_ed25519 -o IdentitiesOnly=yes -o BatchMode=yes -o UserKnownHostsFile=$KEYDIR/known_hosts"
REMOTE=/home/kudo/backups/bicup/mac-$TS

echo "[1/4] Tao backup tren VPS..."
$SSH $R "bash /home/kudo/apps/bicup/scripts/backup-kudo-project.sh $REMOTE >/dev/null && cd $REMOTE && sha256sum -c SHA256SUMS >/dev/null" 2>&1 | grep -v -E 'post-quantum|store now|pq.html' || true
$SSH $R "test -f $REMOTE/SHA256SUMS" 2>/dev/null || { echo "LOI: backup VPS that bai"; exit 1; }

echo "[2/4] Keo ve may Mac (bo runtime Node 62 MB)..."
mkdir -p "$DEST/vps/$TS"
rsync -a -e "$SSH" --exclude runtime.tar.gz "$R:$REMOTE/" "$DEST/vps/$TS/" 2>&1 | grep -v -E 'post-quantum|store now|pq.html' || true
( cd "$DEST/vps/$TS" && grep -v runtime.tar.gz SHA256SUMS | sed "s#$REMOTE/##" | shasum -a 256 -c - )

echo "[3/4] Chup code local (gom lich su git + .env.local)..."
mkdir -p "$DEST/local/$TS"
cd "$PROJECT"
git bundle create "$DEST/local/$TS/git-history.bundle" --all >/dev/null 2>&1 || echo "  (bo qua git bundle)"
tar -czf "$DEST/local/$TS/source.tar.gz" --exclude=./node_modules --exclude=./.next --exclude=./backup \
  --exclude=./.local --exclude='./*.zip' --exclude=./output --exclude=./.playwright-cli --exclude='./KiotViet_Khao-sat*' .
( cd "$DEST/local/$TS" && shasum -a 256 * > SHA256SUMS )

echo "[4/4] Don ban cu (giu $KEEP ban moi nhat moi loai)..."
for kind in vps local; do
  dirs=$(ls -1d "$DEST/$kind"/*/ 2>/dev/null | sort || true)
  n=$(printf "%s\n" "$dirs" | grep -c . || true)
  if [ "$n" -gt "$KEEP" ]; then
    printf "%s\n" "$dirs" | head -n $((n - KEEP)) | while read -r old; do rm -rf "$old" && echo "  xoa $old"; done
  fi
done

echo "XONG: $TS"
du -sh "$DEST/vps/$TS" "$DEST/local/$TS"
grep -o '"count": [0-9]*' "$DEST/vps/$TS/database-status.json" | awk '{printf "%s ", $2}'; echo "(users tournaments profiles players tables wildcard matches audits vip)"
