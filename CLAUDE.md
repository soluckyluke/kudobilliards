@AGENTS.md

# KudoBilliards / BiCup – Hướng dẫn cho Claude

Web app SaaS tổ chức giải billiards cho CLB/BTC (Free 3 giải / VIP 299.000đ/tháng).
Production: https://bicup.kudo.net.vn – có người dùng thật. Chủ dự án: Mr.An (không chuyên kỹ thuật).
Trạng thái, lộ trình, quyết định (BẢN GỐC, đọc đầu mỗi phiên): `docs/project/01_TRANG-THAI.md` → `02_LO-TRINH-SAAS.md` → `03_NHAT-KY-QUYET-DINH.md`.
Quy trình: skill `kudo-bat-dau-phien` · `kudo-deploy` · `kudo-ket-thuc-phien` (trong `.claude/skills/`).
Giao tiếp: tiếng Việt, câu ngắn, ít thuật ngữ, kết luận trước, số liệu thật; thay đổi lớn/chạm production phải trình phương án + chờ anh An duyệt.

## 0. Quy tắc chống sai (BẮT BUỘC – xem quyết định #12 trong 03)
1. **Đọc `docs/project/04_NGHIEP-VU.md` trước mọi việc.** Không tự suy nghĩa thuật ngữ nghiệp vụ (vd `draft` = "Đang ghi danh", CÔNG KHAI – không phải giải nháp ẩn). Mục "❓ CẦN ANH AN XÁC NHẬN" thì hỏi, không đoán.
2. **Đề xuất nào làm ẨN / XÓA / ĐỔI thứ người dùng đang thấy** → tách thành mục riêng và hỏi anh An; KHÔNG gộp vào "sửa lỗi"/"bảo mật"/"dọn dẹp".
3. **Nhãn bằng chứng trong mọi báo cáo:** số liệu gắn **[Đã đo]** hoặc **[Ước tính]**; kết luận gắn **[Đã kiểm chứng]** hoặc **[Giả định]**.
4. Trước khi báo xong việc chạm giao diện/dữ liệu công khai: chạy `node scripts/business-check.js <URL>` (chỉ đọc).

## 1. Tiết kiệm tài nguyên – KHÔNG quét các thư mục này
Thư mục 2,7 GB nhưng code chỉ ~600 KB. Bỏ qua: `node_modules/` `.next/` `.local/` (PostgreSQL local)
`backup/` (dữ liệu cá nhân + secrets) `kudobilliards.zip` `KiotViet_Khao-sat*` `output/` `.playwright-cli/` `data/`.
Code thật nằm ở: `src/` `scripts/` `public/` + file cấu hình gốc. Không in nội dung `.env.local`.

## 2. Bản đồ code
| File | Vai trò |
|---|---|
| src/app/actions.ts (~1.460 dòng) | Giải, cơ thủ, seed, sinh nhánh, Wild Card, kết quả – PHỨC TẠP NHẤT |
| src/app/actions-match.ts | Bắt đầu trận, nhập điểm, sửa kết quả + audit, đẩy nhánh, Elo |
| src/lib/db.ts | Adapter PostgreSQL (API db.prepare().get/all/run, async) + tạo schema/index |
| src/lib/auth.ts, session.ts | Đăng nhập, JWT cookie `kudo_auth`, rate limit in-memory |
| src/proxy.ts | Chặn route (Next 16 dùng proxy.ts thay middleware.ts – không tạo middleware.ts) |
| src/lib/byes.ts | Tự xử lý BYE |
| src/app/components/BracketView.tsx | Giao diện sơ đồ nhánh |
| src/app/page.tsx | Landing marketing |
| src/app/api/* | VIP request, Telegram webhook, setup/test webhook |
| next.config.ts | Security headers + CSP |
9 bảng: users, tournaments, player_profiles, players, tables, wildcard_groups, matches, match_audits, vip_requests.
Thể lệ: single, double, hybrid Top 8 (tên nội bộ cũ `double_to_single_top4`), hybrid Top 16.

## 3. Quy tắc code
- Next.js 16 có thay đổi phá vỡ: đọc `node_modules/next/dist/docs/` trước khi dùng API lạ.
- Mọi truy vấn DB là async – luôn `await` (kiểm tra: `node scripts/check-postgres-awaits.js`).
- Mọi update/delete match/player/table phải khóa theo `tournament_id`; trang quản lý giải phải check quyền sở hữu.
- Thao tác điểm/chuyển nhánh dùng transaction + row lock (tránh 2 người chấm cùng lúc).
- Thay đổi schema: viết migration an toàn trong db.ts (IF NOT EXISTS / ADD COLUMN có default), không xóa cột dữ liệu thật.
- Đổi nghiệp vụ bracket → chạy test tích hợp trước khi báo xong.

## 4. Lệnh
- Claude Code (chạy thẳng trên Mac): `npm run dev -- -p 3005`, `npm run build` chạy được; bật DB local trước: `pg_ctl -D .local/postgres -l .local/postgres.log -o '-h 127.0.0.1 -p 5436 -k /tmp' start`.
- Cowork (máy ảo Linux, node_modules của Mac): KHÔNG build Next trong máy ảo; build thử trên VPS (thư mục release riêng).
| Việc | Lệnh |
|---|---|
| Dấu vân tay code (so local ↔ online) | `node scripts/source-fingerprint.js` |
| Test tích hợp bracket (chỉ DB *_local) | `node scripts/test-postgres.js <sqlite-snapshot>` |
| Đếm + vân tay dữ liệu | `node scripts/database-status.js` |
| Kiểm tra await | `node scripts/check-postgres-awaits.js` |
| Kiểm tra hành vi nghiệp vụ (chỉ đọc) | `node scripts/business-check.js <URL> [--json out.json]` – chạy trên máy có DB tương ứng (local: http://127.0.0.1:3005; VPS: http://127.0.0.1:3005 trong /home/kudo/apps/bicup) |

## 5. Production (VPS)
- SSH (chỉ user kudo, KHÔNG root – root bị chặn trong .claude/settings.json):
  - Claude Code: `ssh -i /Users/soluckyluke/Appsbox/claude-ssh/kudo_bicup_ed25519 -o IdentitiesOnly=yes -o UserKnownHostsFile=/Users/soluckyluke/Appsbox/claude-ssh/known_hosts kudo@103.237.144.234`
  - Cowork: cùng lệnh nhưng đường dẫn `$HOME/mnt/claude-ssh/...` (cần kết nối thư mục claude-ssh + Network access = All domains)
- Trên VPS: `export PATH=/home/kudo/.local/node-v24.15.0/bin:$PATH` · app `/home/kudo/apps/bicup` · PM2 `bicup` · cổng 3005 · config `ecosystem.config.cjs`.
- Backup: `bash /home/kudo/apps/bicup/scripts/backup-kudo-project.sh` → /home/kudo/backups/bicup/<UTC>.
- Deploy: dùng skill `kudo-deploy` (Cowork: `kudo-bicup-deploy`) (release dir → build → backup → hoán đổi → kiểm tra → rollback). Luôn hỏi chủ dự án trước bước hoán đổi.
- KHÔNG dùng: `deploy.sh`, `scripts/prepare-vps-release.js`, hướng dẫn trong `backup/*.txt`, `hdsd.md` mục deploy (đều trỏ bản cũ kudo-beta/public_html).
- KHÔNG ghi database local lên production; KHÔNG chạy migrate-sqlite-to-postgres trên production.

## 6. Git
- Không chạy Claude Code và Cowork cùng sửa code một lúc.
- Commit cuối 10/06/2026; nhiều thay đổi chưa commit – không revert/xóa file khi chưa hỏi.
- git trong thư mục kết nối cần quyền xóa (lock file) → xin quyền trước khi commit.
- Không commit: `.env.local`, `backup/`, `data/`, `.local/`, `*.zip`, khóa SSH.
