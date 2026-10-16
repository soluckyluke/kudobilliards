# 01 · TRẠNG THÁI HIỆN TẠI (handoff) – KudoBilliards / BiCup

> Cập nhật: 2026-10-16 (kết thúc phiên 15–16/10) · BẢN GỐC (Claude Code + Cowork cùng đọc/ghi file này). Ghi đè khi kết thúc phiên.

## 1. Tóm tắt 30 giây
- Sản phẩm: web app tổ chức giải billiards cho CLB/BTC, hướng SaaS (Free 3 giải / VIP 299.000đ/tháng).
- Online: https://bicup.kudo.net.vn – có người dùng thật. Bản đang chạy: commit 924fd48 (FEAT-1), deploy 20261016T031044Z.
- Local ↔ online: KHỚP 90/90 file từng byte (local dư src/.DS_Store – bỏ qua). Không push (anh An chặn).
- Phiên này: commit toàn bộ code (P1-1) → AUDIT 28 lỗi → FIX-1 ẩn SĐT (deploy) → RESPONSIVE 13 lỗi → UI-1 điện thoại BTC/trọng tài (deploy) → UI-HOTFIX cột Hạng (deploy).
- Việc kế tiếp: UI-2 (trang khán giả trên điện thoại) – xem mục 6.

## 2. Bản đồ hệ thống
| Mục | Giá trị |
|---|---|
| Code local | /Users/soluckyluke/Appsbox/Antigravityprojects/kudobilliards |
| Khóa SSH của Claude | /Users/soluckyluke/Appsbox/claude-ssh/kudo_bicup_ed25519 (+ known_hosts cùng thư mục) |
| VPS | 103.237.144.234 · AlmaLinux 9.7 · DirectAdmin :2222 |
| User chạy app | kudo (SSH bật, /bin/bash) – Claude chỉ dùng user này |
| App online | /home/kudo/apps/bicup · PM2 `bicup` · cổng 3005 · Node 24.15.0 (/home/kudo/.local/node-v24.15.0/bin) |
| Bản cũ để rollback | /home/kudo/apps/prev-20261016T031044Z (UI-HOTFIX) · prev-20261015T175833Z (UI-1) – giữ 2 bản; đã xóa 160533Z + 173931Z ngày 16/10 (anh An duyệt) |
| Database prod | PostgreSQL 13.23, db kudobilliards, user kudo_app, 127.0.0.1:5432 |
| Database local | PostgreSQL 16, cổng 5436, db kudobilliards_local (.local/postgres) – KHÔNG nối prod. Local có 9 giải (khác snapshot 8 giải → test-postgres.js dừng ở bước kiểm migration) |
| Backup prod | bash scripts/backup-kudo-project.sh → /home/kudo/backups/bicup/<UTC>; mới nhất pre-deploy-20261015T175833Z |
| Backup về Mac | scripts/backup-to-mac.sh → KudoBilliards_Backups/{vps,local}/<UTC>; mới nhất vps/20261015T174757Z |
| Báo cáo phiên này | docs/project/AUDIT-2026-10-15.md · docs/project/RESPONSIVE-2026-10-15.md · ảnh/số đo: output/responsive-2026-10-15, output/ui1-*, output/hotfix-* (git bỏ qua) |

## 3. Số liệu production (15/10/2026 18:00 UTC, scripts/database-status.js)
users 4 · tournaments 10 · player_profiles 312 · players 216 · tables 88 · wildcard_groups 4 · matches 454 · match_audits 6 · vip_requests 0.
Không đổi suốt 3 lần deploy hôm 15/10. Mốc 13/10: 8 giải, 184 lượt cơ thủ, 399 trận.

## 4. Đã xong gần đây (15–16/10/2026)
- **FEAT-1** (924fd48, deploy 20261016T031044Z): thời gian diễn ra + địa điểm giải, nhiều cơ sở CLB (bảng club_venues + tournaments.starts_at/ends_at/venue_id, migration chỉ thêm, tự chạy khi app khởi động). Local: migration chạy 2 lần trên bản sao không lỗi, số dòng không đổi; múi giờ 19:00 VN → 12:00Z đúng với TZ=UTC và TZ=Asia/Ho_Chi_Minh; 18/18 quy tắc; hiển thị 26/26; 0 SĐT/owner_id/email. Production: build thử với DATABASE_URL giả (không chạm DB); sau hoán đổi có club_venues (0 dòng) + 3 cột, 9 bảng cũ không đổi, 10/10 giải hiện "Chưa cập nhật lịch" + địa chỉ cơ sở chính, 10/10 trang khán giả 0 SĐT/owner_id/email, đo responsive 16 + 72 lượt không xấu hơn, 0 lỗi JS, log không lỗi migration.
- **UI-HOTFIX** (05ad52f, deploy 20261015T175833Z): danh sách cơ thủ trang khán giả – cột Hạng trên điện thoại 0% → 100% số dòng nằm trong màn hình (72/72 phép đo, 3 giải svhn/c6ea70d5/515c58c3 × 12 cấu hình). PC/iPad giữ nguyên vị trí cột; ảnh khác 0–0,06%. 0 lỗi JS.
  - SỰ CỐ lúc deploy: Claude lỡ chạy lại script hoán đổi lần 2 (chạy nền) → thư mục bicup bị chuyển vào prev-20261015T175833Z/bicup ~30 giây (app vẫn trả 200). Đã chuyển về + restart; Bước 6 chạy lại đạt. Cowork kiểm tra độc lập: VPS đúng cấu trúc, PM2 lưu đúng thư mục, 86/86 file khớp, dữ liệu không đổi. Cowork đã thêm chốt chặn vào Bước 5 của .claude/skills/kudo-deploy/SKILL.md.
- **UI-1** (ac62b3c, deploy 20261015T173931Z): giao diện điện thoại cho BTC/trọng tài – R01 R02 R04 R06 R09 R10 R11. Đo 446 lượt trước/sau: tràn ngang trang nháp/admin 588px → 0; cửa sổ bật lên nút khuất 20 → 0, nút chính ngoài màn 27 → 0; ô nhập < 16px 1.562 → 0; "Invalid Date" → giờ VN đúng (15:52 15/10/2026 cho 2026-10-15T08:52:59.121Z). Bấm thật ở 320/375/xoay ngang: lưu sửa kết quả 4/4, đóng cửa sổ 4/4. Production sau deploy: 24 lượt đo không xấu hơn, 0 lỗi JS.
- **RESPONSIVE** audit: 746 lượt đo (5 nhóm thiết bị, WebKit + Chromium) → 13 lỗi (docs/project/RESPONSIVE-2026-10-15.md).
- **FIX-1** (a1bc693, deploy 20261015T160533Z): ẩn SĐT/owner_id ở trang khán giả + TV, TV chỉ chủ giải/super admin, getMatchAudits khóa quyền, trang chủ ẩn giải nháp (A01 A21 A22 A26). Production: SĐT lộ svhn 36 + c6ea70d5 21 → 0 ở 10/10 giải.
- **AUDIT**: 28 mục (🔴1 🟠5 🟡5 ⚪17), 88/88 kịch bản sinh nhánh 3–64 người chạy hết giải (docs/project/AUDIT-2026-10-15.md).
- **P1-1**: commit toàn bộ code (754c3aa→6b50b9e) + tag prod-2026-10-15.
- Trước đó: 12–13/10 SQLite → PostgreSQL; 15/10 app sang user kudo + domain bicup.kudo.net.vn; cấu hình Claude Code (.claude/, docs/project).

## 5. Đang dở dang
- Không có việc code dở. Local = online.
- Đã ghi nhận nhưng chưa sửa: xem mục 6 (UI-2, FIX-2, FIX-3) và các file AUDIT/RESPONSIVE.

## 6. Việc tiếp theo (theo thứ tự)
1. **UI-2** – trang khán giả trên điện thoại:
   - R05: tab Top cơ thủ tràn 241–350px. Bảng "Bảng xếp hạng chung cuộc" có minWidth 620px (PublicTournamentOverview.tsx:795) → cột HẠNG 0% dòng trong màn hình trên mọi điện thoại, 320/360px khuất cả cột CƠ THỦ. Lưới "Top n" (dòng ~710/731) cột cố định 100/84/130px.
   - R07: trang CLB /c/<slug> thẻ giải minmax(350px) tràn 62px.
   - R08: màn 320px tràn 11–22px (dashboard thẻ giải, upgrade, khán giả "Thời gian diễn ra").
   - Đếm sai "giải đang LIVE" (tính cả giải nháp) ở c/[club_slug]/page.tsx:52.
2. **P0**: mật khẩu admin (đang hoãn theo quyết định anh An) · HSTS · đăng ký lại webhook Telegram · nâng Next.js 16.3.3 → bản vá (A05, npm audit 1 critical).
3. **FIX-2** – sửa kết quả trận: A06 (thiếu await, actions-match.ts:233-244) · A03 (sửa sau khi xong giải) · A09 (trận sau đang đánh) · A02 (Top 8/16 không cập nhật) · A08 (Elo) · A10 (tỉ số ngược người thắng).
4. **FIX-3** – doanh thu: A04 VIP không hết hạn · A07 vượt giới hạn Free khi gửi đồng thời · A24 Free không xóa được giải.
5. **UI-3** – TV 4K hiển thị nhỏ (R13), tên dài bị cắt ở podium TV (R14).

## 7. Rủi ro đã biết
- VPS giữ đúng 2 thư mục prev-* (đã xóa 2 bản cũ 16/10, không còn bản lộ SĐT). Ổ đĩa XFS có reflink: cp -a node_modules dùng chung khối dữ liệu → du báo ~677 MB/bản nhưng mỗi bản cũ thực chiếm ~80 MB (xóa 2 bản chỉ trả 165 MB). Đĩa / còn trống 39 GB/96 GB.
- Tiến trình PM2 God Daemon (PID 49391) có thư mục làm việc là prev-20261015T160533Z đã xóa – vô hại (app dùng đường dẫn tuyệt đối /home/kudo/apps/bicup), tự hết khi VPS khởi động lại hoặc `pm2 update`.
- Giải cũ (10 giải production) chưa có lịch: hiện "Chưa cập nhật lịch" đến khi chủ giải bấm "Sửa lịch & địa điểm".
- 🔴 Super admin production vẫn là superadmin@billiards.com / admin123; repo GitHub cũ (công khai) có mật khẩu này trong src/lib/db.ts. Anh An hoãn đổi (#8).
- Next.js 16.3.3 có lỗ hổng đã công bố (A05) – chưa nâng.
- AUTH_SECRET cũ lộ trong lịch sử git (87fba94): production không dùng mã này.
- Test tích hợp scripts/test-postgres.js không chạy được vì DB local lệch snapshot (A17).
- Rate limit đăng nhập in-memory, dựa X-Forwarded-For (A11); chưa có đổi/quên mật khẩu; CSP còn unsafe-inline/unsafe-eval.
- Landing ghi 50+ CLB / 500+ giải / 10.000+ cơ thủ ≠ thật (4 tài khoản, 10 giải).
- hdsd.md, deploy.sh, backup/*.txt còn hướng dẫn cũ – không dùng.
- Không chạy Claude Code và Cowork cùng sửa code một lúc.
- Deploy: Bước 5 (hoán đổi) chỉ chạy đúng 1 lần, không chạy nền; Bước 6 phải dùng lệnh chỉ-kiểm-tra (bài học sự cố 15/10).

## 8. Cần anh quyết
- Thử trên iPhone thật: ô nhập không tự phóng to; cửa sổ nhập điểm/sửa kết quả thấy nút Đóng + Xác nhận thắng; cột Hạng hiện ở danh sách cơ thủ.
- Có làm menu riêng cho điện thoại không (hiện thanh trên chỉ có logo).
- Duyệt thứ tự mục 6; chốt mục tiêu chỉ số SaaS (02 mục 3); số liệu landing sửa theo số thật hay ẩn.

## 9. Tín hiệu hướng mới
- KiotViet_Khao-sat/: 93 ảnh khảo sát → module "Tính tiền giờ bàn / quản lý quán".
- "Claude outputs/": 6 skill quy trình cho dự án KUDO quản lý quán (docs/00–05 + app/) – chưa tồn tại.
