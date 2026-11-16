---
name: kudo-bat-dau-phien
description: Bắt đầu phiên làm việc KudoBilliards/BiCup – đọc handoff, kiểm tra nhanh local + production, đề xuất ≤3 việc rồi chờ anh An duyệt. Dùng khi anh nói "bắt đầu phiên", "làm tiếp".
---

# Bắt đầu phiên

KHÔNG viết code trước khi anh An trả lời "OK".

1. Đọc: `docs/project/01_TRANG-THAI.md` → phần đang làm trong `docs/project/02_LO-TRINH-SAAS.md` → 2 mục mới nhất `docs/project/03_NHAT-KY-QUYET-DINH.md`. Không quét thư mục khác.
2. Kiểm tra sức khỏe – 1 lệnh duy nhất:
```bash
git status --short | wc -l; git log -1 --format='%ad %s' --date=short; node scripts/source-fingerprint.js
ssh -i /Users/soluckyluke/Appsbox/claude-ssh/kudo_bicup_ed25519 -o IdentitiesOnly=yes -o BatchMode=yes -o ConnectTimeout=10 -o UserKnownHostsFile=/Users/soluckyluke/Appsbox/claude-ssh/known_hosts kudo@103.237.144.234 'export PATH=/home/kudo/.local/node-v24.15.0/bin:$PATH; cd /home/kudo/apps/bicup && node scripts/source-fingerprint.js && pm2 jlist | node -e "let s=\"\";process.stdin.on(\"data\",d=>s+=d).on(\"end\",()=>JSON.parse(s).forEach(p=>console.log(p.name,p.pm2_env.status,\"restarts=\"+p.pm2_env.restart_time)))" && node scripts/database-status.js | grep "\"count\"" | tr -d " \n"; echo; ls -1t /home/kudo/backups/bicup | grep -v business-check | head -1; quota -s | tail -1; uptime -s; node -' < .claude/skills/kudo-deploy/live-check.js 2>&1 | grep -v -E 'post-quantum|store now|pq.html'
```
   - Chạy trong `bash <<'EOF' … EOF` (zsh). Dòng cuối: backup mới nhất · quota (dùng/mềm/cứng) · lúc VPS khởi động · `TRAN_DANG_DANH` + giải đang mở.
   - `TRAN_DANG_DANH` > 0 → phiên này không deploy/restart; chỉ làm local.
   - Online có thể dư các file rác macOS `._*` trong `src/` → không tính là lệch. `next.config.ts` local có `allowedDevOrigins` (chỉ dev) → không tính là lệch, không deploy.
   - Local có thể dư 4 script chuyển máy chủ (activate-kudo-move.sh, prepare-kudo-move.sh, bicup-domain.htaccess, bicup.ecosystem.cjs) → không tính là lệch; khác file khác thì liệt kê.
   - Thứ tự số đếm database-status: users, tournaments, player_profiles, players, tables, wildcard_groups, matches, match_audits, vip_requests.
   - Lỗi "UNPROTECTED PRIVATE KEY" → `chmod 600` file khóa. "Permission denied" → khóa đã bị gỡ khỏi VPS.
3. So với 01_TRANG-THAI: app không online, restart tăng, VPS khởi động lại, code lệch, backup > 7 ngày, dữ liệu giảm, quota > 80% mức mềm → nêu rõ.
   Mỗi việc đề xuất ghi kèm cỡ việc (Nhỏ/Vừa/Lớn) và chuỗi skill theo CLAUDE.md mục 0b.
4. Báo cáo (tiếng Việt, ngắn, có số) rồi DỪNG:
```
📍 Online ✅/❌ · code local↔online: khớp/lệch n file · backup gần nhất: <ngày> · git chưa commit: n file
📊 Dữ liệu: x giải · y trận (so lần trước +a/+b)
🔎 Khác handoff: … (hoặc Không)
🎯 Đề xuất (≤3, mã trong 02): Px-y – … · tiêu chí đạt · rủi ro · dự phòng
⚠️ Cần anh quyết: …
→ Anh trả lời "OK" hoặc chỉnh danh sách.
```
