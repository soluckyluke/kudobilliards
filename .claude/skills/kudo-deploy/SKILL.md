---
name: kudo-deploy
description: Deploy KudoBilliards/BiCup từ máy Mac lên production an toàn – build thử thư mục riêng, backup, hỏi xác nhận, hoán đổi, kiểm tra, rollback. Dùng khi anh An nói "deploy", "đưa lên online".
---

# Deploy BiCup lên production

Bản đang chạy KHÔNG bị đụng tới trước Bước 5. Bước 5 chỉ làm sau khi anh An trả lời "OK deploy". Lỗi ở bất kỳ bước nào → dừng, báo cáo, không thử bừa.

Biến dùng chung (khai báo lại trong mỗi lệnh Bash):
```bash
K=/Users/soluckyluke/Appsbox/claude-ssh/kudo_bicup_ed25519
SSHO="-i $K -o IdentitiesOnly=yes -o BatchMode=yes -o UserKnownHostsFile=/Users/soluckyluke/Appsbox/claude-ssh/known_hosts"
R=kudo@103.237.144.234
NODE='export PATH=/home/kudo/.local/node-v24.15.0/bin:$PATH'
TS=<tạo 1 lần: date -u +%Y%m%dT%H%M%SZ, dùng xuyên suốt>
FILES=<danh sách file đổi ở Bước 0, đường dẫn tương đối, cách nhau bằng dấu cách>
```
Shell của Claude Code là zsh: chạy mọi lệnh dưới đây trong `bash <<'EOF' … EOF` (zsh không tách `$SSHO`); thêm `ssh -n` khi lệnh không gửi stdin.

## Bước 0 – Điều kiện
- **Không có trận đang đánh + còn quota** (chỉ đọc). `TRAN_DANG_DANH` > 0 → DỪNG, hẹn lúc khác trừ khi anh An duyệt riêng. Quota còn < 1 GB tới mức mềm → dọn trước (mỗi deploy ≈ 770 MB).
```bash
ssh $SSHO $R "$NODE; cd /home/kudo/apps/bicup && node -; quota -s | tail -1" < .claude/skills/kudo-deploy/live-check.js
```
- Việc đã qua chuỗi skill ở CLAUDE.md mục 0b (test/kiểm chứng/code-review theo cỡ việc); chưa qua → quay lại làm, không deploy.
- `FILES` KHÔNG được chứa: `next.config.ts` chỉ khác dòng `allowedDevOrigins`, `docs/`, `CLAUDE.md`, `.claude/`, script thử nghiệm chưa duyệt.
- `npm run build` local pass (cần PostgreSQL local cổng 5436 nếu trang đọc DB lúc build).
- So `node scripts/source-fingerprint.js` local vs online; giống → "không có gì để deploy", dừng.
- Liệt kê file thay đổi (so sha256 từng file 2 bên). Đổi schema DB hoặc package-lock.json → ghi rõ rủi ro.
- Đọc `docs/project/04_NGHIEP-VU.md`; đối chiếu thay đổi với bảng "Trang → hiển thị gì → cho ai".
- **Mốc nghiệp vụ TRƯỚC deploy** (chỉ đọc; script gửi qua stdin nên chạy được cả khi bản online chưa có file):
```bash
ssh $SSHO $R "mkdir -p /home/kudo/backups/bicup/business-check && cd /home/kudo/apps/bicup && $NODE && node - http://127.0.0.1:3005 --json /home/kudo/backups/bicup/business-check/$TS-truoc.json" < scripts/business-check.js | tail -15
```
  Mục FAIL ngay ở mốc trước = lỗi có sẵn (không do lần deploy này) → ghi rõ trong báo cáo.

## Bước 1 – Tạo thư mục release = bản online + đúng các file đã đổi (không ảnh hưởng bản chạy)
Theo quyết định #19 và #18: online là chuẩn. KHÔNG rsync cả thư mục làm việc local (sẽ đẩy docs, script nháp, cấu hình dev lên).
```bash
ssh -n $SSHO $R "set -e; mkdir -p /home/kudo/apps/releases/$TS && rsync -a --exclude node_modules --exclude .next --exclude public/uploads --exclude '._*' /home/kudo/apps/bicup/ /home/kudo/apps/releases/$TS/"
rsync -azR -e "ssh $SSHO" $FILES $R:/home/kudo/apps/releases/$TS/
```
- File bị xóa ở local: xóa tay đúng file đó trong `releases/$TS` và ghi vào báo cáo.
- Kiểm tra: sha256 từng file trong `releases/$TS` so với local chỉ còn khác ở những file cố ý không deploy.

## Bước 2 – Ghép cấu hình production + thư viện
```bash
ssh $SSHO $R "$NODE; set -e; L=/home/kudo/apps/bicup; N=/home/kudo/apps/releases/$TS
cp -a \$L/.env.local \$N/.env.local; cp -a \$L/ecosystem.config.cjs \$N/
mkdir -p \$N/public; cp -a \$L/public/uploads \$N/public/uploads
if cmp -s \$L/package-lock.json \$N/package-lock.json; then cp -a \$L/node_modules \$N/node_modules; echo DEPS=copied; else cd \$N && npm ci --no-audit --no-fund; echo DEPS=installed; fi"
```
Không symlink node_modules (Turbopack từ chối).

## Bước 3 – Build thử trên VPS
```bash
ssh $SSHO $R "$NODE; cd /home/kudo/apps/releases/$TS && DATABASE_URL=postgresql://nobody:nopass@127.0.0.1:1/khong_ton_tai npm run build 2>&1 | tail -25 && node scripts/check-postgres-awaits.js"
```
- Build bằng DATABASE_URL giả: build không được chạm DB production (migration chỉ chạy 1 lần khi app mới khởi động ở Bước 5).

## Bước 4 – Backup + chụp số liệu
```bash
ssh $SSHO $R "$NODE; bash /home/kudo/apps/bicup/scripts/backup-kudo-project.sh /home/kudo/backups/bicup/pre-deploy-$TS && cd /home/kudo/backups/bicup/pre-deploy-$TS && sha256sum -c SHA256SUMS"
```

## ⛔ Dừng – xin xác nhận
BẮT BUỘC in bảng **"NGƯỜI DÙNG SẼ THẤY GÌ KHÁC"** (lời thường, không thuật ngữ) theo 3 vai, mỗi dòng: trang · trước · sau. Vai/trang không đổi ghi rõ "Không đổi".

| Vai | Trang | Trước | Sau |
|---|---|---|---|
| Khách (không đăng nhập) | … | … | … |
| CLB (chủ giải) | … | … | … |
| Super admin | … | … | … |

- Có dòng nào làm **ẨN / XÓA / ĐỔI** thứ người dùng đang thấy mà anh An chưa duyệt riêng → DỪNG, hỏi anh trước (CLAUDE.md mục 0).
- Báo tiếp: file đổi, kết quả build, kết quả business-check mốc trước, đường dẫn backup, gián đoạn dự kiến ~5–15 giây, cách rollback, số thư mục prev-* sau hoán đổi. Chờ "OK deploy".

## Bước 5 – Hoán đổi (CHẠY ĐÚNG 1 LẦN, KHÔNG chạy nền, KHÔNG chạy lại)
```bash
ssh $SSHO $R "$NODE; set -e; cd /home/kudo/apps
[ -d releases/$TS/.next ] || { echo 'DUNG: khong co ban build releases/$TS (co the da hoan doi roi)'; exit 1; }
[ ! -e prev-$TS ] || { echo 'DUNG: prev-$TS da ton tai – da hoan doi truoc do, khong chay lai'; exit 1; }
[ ! -e bicup/bicup ] || { echo 'DUNG: thu muc bicup bat thuong'; exit 1; }
mv bicup prev-$TS && mv releases/$TS bicup; pm2 restart bicup --update-env && sleep 6 && pm2 save"
```
- Lệnh này chỉ được gõ 1 lần trong 1 lượt deploy. Không thêm `&` (chạy nền), không gói vào vòng lặp/script chạy lại.
- Nếu báo "DUNG" → không thử lại, chuyển sang Bước 6 để kiểm tra hiện trạng và báo anh An.
- Sau hoán đổi: `ls /home/kudo/apps` phải có đúng `bicup`, các `prev-*`, `releases` – không có thư mục lồng nhau.

## Bước 6 – Kiểm tra
```bash
ssh $SSHO $R "$NODE; cd /home/kudo/apps/bicup
for u in / /login /tournament/giai-billiards-svhn-2026-lan1-1787110831561/view; do echo \$u \$(curl -s -o /dev/null -w '%{http_code}' http://127.0.0.1:3005\$u); done
echo test-telegram \$(curl -s -o /dev/null -w '%{http_code}' http://127.0.0.1:3005/api/test-telegram) '(mong 401)'
echo setup-webhook \$(curl -s -o /dev/null -w '%{http_code}' http://127.0.0.1:3005/api/setup-webhook) '(mong 405)'
curl -sI http://127.0.0.1:3005/ | grep -i -E 'x-frame|content-security|x-powered' | cut -c1-60
pm2 jlist | node -e 'let s=\"\";process.stdin.on(\"data\",d=>s+=d).on(\"end\",()=>JSON.parse(s).forEach(p=>console.log(p.name,p.pm2_env.status,p.pm2_env.restart_time)))'
node scripts/database-status.js | grep count > /tmp/after-$TS.txt; diff <(grep count /home/kudo/backups/bicup/pre-deploy-$TS/database-status.json) /tmp/after-$TS.txt && echo DATA=unchanged
pm2 logs bicup --lines 30 --nostream 2>&1 | grep -i -E 'error|fail' | tail -5
node scripts/source-fingerprint.js"
```
**Kiểm tra nghiệp vụ SAU deploy + so với mốc trước:**
```bash
ssh $SSHO $R "cd /home/kudo/apps/bicup && $NODE && node - http://127.0.0.1:3005 --json /home/kudo/backups/bicup/business-check/$TS-sau.json" < scripts/business-check.js | tail -15
ssh $SSHO $R "cd /home/kudo/apps/bicup && $NODE && node - --compare /home/kudo/backups/bicup/business-check/$TS-truoc.json /home/kudo/backups/bicup/business-check/$TS-sau.json" < scripts/business-check.js
```
Đạt: 3 trang 200 · 401 · 405 · có CSP · không X-Powered-By · bicup online · dữ liệu không giảm · sha256 từng file = local (trừ file cố ý không deploy ở Bước 0) · **business-check "không mục nào xấu đi"**.
- Có mục **PASS→FAIL** → ROLLBACK ngay (trừ khi đúng thay đổi anh An đã duyệt trong bảng "NGƯỜI DÙNG SẼ THẤY GÌ KHÁC" – khi đó ghi rõ lý do).

## Rollback (Bước 6 không đạt)
```bash
ssh $SSHO $R "$NODE; set -e; cd /home/kudo/apps; mv bicup releases/failed-$TS && mv prev-$TS bicup && pm2 restart bicup --update-env && pm2 save"
```
Không restore database trừ khi dữ liệu hỏng VÀ anh An đồng ý (mất dữ liệu phát sinh sau backup).

## Bước 7 – Ghi nhận
- Giữ 2 bản prev-* gần nhất; xóa bản cũ hơn khi anh đồng ý.
- Cập nhật docs/project/01_TRANG-THAI.md (mục 4, 6), thêm mục 03 nếu có quyết định.
- Báo cáo: `🚀 Deploy <TS> ✅/❌ · gián đoạn ~x giây · n file · kiểm tra 3/3 trang, 2/2 API, dữ liệu không giảm · backup pre-deploy-<TS> · rollback 1 lệnh`.
