# 01 · TRẠNG THÁI HIỆN TẠI (handoff) – KudoBilliards / BiCup

> Cập nhật: 2026-10-15 · BẢN GỐC (Claude Code + Cowork cùng đọc/ghi file này). Ghi đè khi kết thúc phiên.

## 1. Tóm tắt 30 giây
- Sản phẩm: web app tổ chức giải billiards cho CLB/BTC, hướng SaaS (Free 3 giải / VIP 299.000đ/tháng).
- Online: https://bicup.kudo.net.vn – đang có người dùng thật.
- Local ↔ online: ĐỒNG BỘ (86/86 file giống từng byte sau deploy UI-1 lúc 17:41 UTC 15/10; local có thêm src/.DS_Store – bỏ qua).
- Việc kế tiếp đề xuất: P0 an toàn production → P1 lưu code vào git + test bracket (02_LO-TRINH-SAAS).

## 2. Bản đồ hệ thống
| Mục | Giá trị |
|---|---|
| Code local | /Users/soluckyluke/Appsbox/Antigravityprojects/kudobilliards |
| Khóa SSH của Claude | /Users/soluckyluke/Appsbox/claude-ssh/kudo_bicup_ed25519 (+ known_hosts cùng thư mục) |
| VPS | 103.237.144.234 · AlmaLinux 9.7 · DirectAdmin :2222 |
| User chạy app | kudo (SSH bật, /bin/bash) – Claude chỉ dùng user này |
| App online | /home/kudo/apps/bicup · PM2 `bicup` · cổng 3005 · Node 24.15.0 (/home/kudo/.local/node-v24.15.0/bin) |
| Database prod | PostgreSQL 13.23, db kudobilliards, user kudo_app, 127.0.0.1:5432 |
| Database local | PostgreSQL 16, cổng 5436, db kudobilliards_local (thư mục .local/postgres) – KHÔNG nối prod |
| Backup prod | bash scripts/backup-kudo-project.sh (user kudo) → /home/kudo/backups/bicup/<UTC> |

## 3. Số liệu production (15/10/2026, scripts/database-status.js)
users 4 · tournaments 10 · player_profiles 312 · players 216 · tables 88 · matches 454 · match_audits 6 · vip_requests 0.
Mốc 13/10: 8 giải, 184 lượt cơ thủ, 399 trận.

## 4. Đã xong gần đây
- 15/10 17:41 UTC: DEPLOY UI-1 (ac62b3c) – giao diện điện thoại cho BTC/trọng tài (R01 R02 R04 R06 R09 R10 R11). Kiểm tra: 3 trang 200, API 401/405, dữ liệu không đổi, 10/10 giải SĐT=0; đo responsive production 24 lượt (375 WebKit / 820 WebKit / 1440 Chromium) không xấu hơn, 0 lỗi JS, login/register 375px ô nhập 16px. Backup pre-deploy-20261015T173931Z; bản cũ prev-20261015T173931Z (FIX-1) + prev-20261015T160533Z.
- 15/10: RESPONSIVE audit – 13 lỗi (docs/project/RESPONSIVE-2026-10-15.md).
- 15/10 16:07 UTC: DEPLOY FIX-1 (a1bc693) – ẩn SĐT/owner_id trang khán giả + TV, TV chỉ chủ giải/super admin, getMatchAudits khóa quyền, trang chủ ẩn giải nháp (A01 A21 A22 A26). Kiểm tra: 10/10 giải SĐT=0 (trước: svhn 36, c6ea70d5 21), owner_id=0, 2 giải nháp không còn trên trang chủ, TV khách → 307; 3 trang 200, API 401/405, dữ liệu không đổi. Backup pre-deploy-20261015T160533Z; bản cũ /home/kudo/apps/prev-20261015T160533Z (rollback 1 lệnh).
- 15/10: AUDIT (Claude Code) – 28 mục, docs/project/AUDIT-2026-10-15.md.
- 05–10/06: Claude Code (Sonnet 4.6) – 17 commit: bảo mật, bracket, landing, đăng ký, VIP panel, podium.
- 08–10/2026: hardening bảo mật, Next 16.3.3, PostgreSQL (CHƯA commit).
- 12–13/10: SQLite → PostgreSQL, test tích hợp 16/24/32 người, phát hành c6d142b8….
- 15/10: P1-1 xong – 4 commit + tag prod-2026-10-15 (Claude Code), Cowork kiểm tra lại: khớp.
- 15/10: backup pre-p0-1-20261015T113620Z; đặt công cụ đổi mật khẩu admin (chưa dùng).
- 15/10: app sang user kudo + domain bicup.kudo.net.vn; SSH cho Claude; cấu hình Project + Claude Code (.claude/settings.json, .claude/skills, docs/project).

## 5. Đang dở dang
- Anh An quyết 15/10: KHÔNG đẩy code lên GitHub (đã chặn git push trong .claude/settings.json). Git chỉ dùng làm lịch sử phiên bản trên máy Mac.
- Backup về máy Mac: script scripts/backup-to-mac.sh đã viết, chờ anh cấp quyền thư mục KudoBilliards_Backups để chạy lần đầu.

## 6. Việc tiếp theo (chờ anh An duyệt)
1. P0-1 Đổi/xóa super admin mặc định trên production.
2. P0-2 Đăng ký lại Telegram webhook cho domain mới.
3. P0-3 Header HSTS + A05 nâng Next.js (gộp 1 lần deploy).
4. UI-2 (trang khán giả: R05 tab Top tràn 295px, R07, R08) + UI-3 còn lại (R10 ngoài trang quản lý, iPad ô nhập 14px).
5. FIX-2 theo AUDIT: A06 + A03 + A09 → A02 (sửa kết quả an toàn), rồi A04 VIP hết hạn, A07 giới hạn Free.

## 7. Rủi ro đã biết
- 🔴 Super admin production vẫn là superadmin@billiards.com / admin123; repo GitHub soluckyluke/kudobilliards đang CÔNG KHAI và có sẵn mật khẩu này trong src/lib/db.ts. Anh An hoãn đổi (15/10).
- AUTH_SECRET cũ bị lộ trong lịch sử git (87fba94): production KHÔNG dùng mã này (đã đối chiếu băm); chỉ local dùng.
- 4 tháng code chưa commit.
- Landing ghi 50+ CLB / 500+ giải / 10.000+ cơ thủ ≠ thật (4 tài khoản, 10 giải).
- Thư mục local 2,73 GB (.next 1,1 GB, node_modules 501 MB, backup/ 500 MB có dữ liệu cá nhân, kudobilliards.zip 493 MB).
- hdsd.md, deploy.sh, backup/*.txt còn hướng dẫn cũ – không dùng.
- Rate limit in-memory; chưa có đổi/quên mật khẩu; CSP còn unsafe-inline/unsafe-eval.
- Không chạy Claude Code và Cowork cùng sửa code một lúc (dễ ghi đè nhau).

## 8. Cần anh quyết
- Duyệt thứ tự P0 → P1 ở mục 6.
- Chốt mục tiêu chỉ số SaaS (02 mục 3).
- Số liệu landing: sửa theo số thật hay ẩn?

## 9. Tín hiệu hướng mới
- KiotViet_Khao-sat/: 93 ảnh khảo sát → module "Tính tiền giờ bàn / quản lý quán".
- "Claude outputs/": 6 skill quy trình cho dự án KUDO quản lý quán (docs/00–05 + app/) – chưa tồn tại.
