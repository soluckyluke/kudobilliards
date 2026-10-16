# 03 · NHẬT KÝ QUYẾT ĐỊNH – KudoBilliards / BiCup

> BẢN GỐC. Mới nhất ở trên. Ghi: bối cảnh (số liệu) · quyết định · lý do · cách quay lại. Trạng thái: Đề xuất / Đã chấp nhận / Thay thế bởi #n.

## #14 · 2026-10-16 · Giao diện điện thoại gọn: thẻ giãn gần sát mép – Đã chấp nhận (Cowork duyệt ảnh)
- Bối cảnh: ở 375px, khung trang 32px + thẻ 24px → chữ chỉ dùng 63–83% bề ngang. Yêu cầu "lề 12px" và "≥ 90%" không thể cùng đạt nếu thẻ vẫn nằm trong lề 12px (chữ cách mép 25px = 87%).
- Quyết định: chỉ dưới 640px – chữ trên trang cách mép 12px; thẻ giãn ra cách mép 4px, lề trong 12px, viền vẽ bằng box-shadow (không chiếm chỗ) → chữ trong thẻ cách mép 16px; khung lồng khung bỏ lề/viền bên trong. iPad/PC/TV không đổi (28/30 ảnh giống 0%).
- Quay lại: xóa khối "UI-COMPACT" cuối src/app/globals.css (+ khối 639px trong src/app/page.tsx).

## #13 · 2026-10-16 · Anh An chốt 6 quyết định nghiệp vụ – Đã chấp nhận
- Ghi đầy đủ ở 04_NGHIEP-VU.md mục 7: 2 giải demo do anh xóa · "Đang diễn ra" khi tạo sơ đồ · CLB xóa được giải Đang ghi danh [SAAS-1] · Free 5 giải trọn đời [SAAS-1] · VIP 30 ngày + nhắc trước 3 ngày, anna tính từ ngày deploy SAAS-1 [SAAS-1] · Elo top 50 công khai · giữ tên/thể lệ.

## #12 · 2026-10-16 · Quy trình chống sai (5 chốt) – Đã chấp nhận
- Bối cảnh: FIX-1 (15/10) hiểu nhầm `draft` = "giải nháp ẩn" (thực tế = "Đang ghi danh", công khai) → giấu mất giải khỏi trang chủ ~12 giờ; kiểm tra lúc deploy không bắt được vì chỉ đo bảo mật/giao diện, không đo hành vi nghiệp vụ.
- 5 chốt:
  1. **Bảng nghiệp vụ** docs/project/04_NGHIEP-VU.md (rút từ code, có file:dòng) – đọc trước mọi việc; mục chưa chắc ghi "❓ CẦN ANH AN XÁC NHẬN", không đoán.
  2. **Tách đề xuất ẩn/xóa/đổi** thứ người dùng đang thấy khỏi "sửa lỗi" – phải hỏi anh An riêng (CLAUDE.md mục 0).
  3. **Nhãn bằng chứng** trong báo cáo: số liệu [Đã đo]/[Ước tính], kết luận [Đã kiểm chứng]/[Giả định].
  4. **Bảng "NGƯỜI DÙNG SẼ THẤY GÌ KHÁC"** (khách / CLB / admin; trang · trước · sau) bắt buộc trước khi xin "OK deploy" (skill kudo-deploy).
  5. **scripts/business-check.js** (chỉ đọc: GET không đăng nhập + DB read-only) chạy ở Bước 0 và Bước 6 của deploy, so sánh; mục PASS→FAIL → rollback. Đã thử: trên bản có lỗi 9e669db bắt được 5 mục FAIL (trang chủ "Đang ghi danh 0/2"…), so sánh báo "5 mục xấu đi → ROLLBACK".
- Quay lại: bỏ mục 0 trong CLAUDE.md và các bước business-check trong skill; tài liệu vẫn dùng được.

## #11 · 2026-10-15 · Deploy: Bước 5 hoán đổi chỉ chạy 1 lần, có chốt chặn – Đã chấp nhận
- Bối cảnh: deploy UI-HOTFIX, Claude chạy lại script hoán đổi lần 2 ở chế độ nền → thư mục bicup bị lồng vào prev-20261015T175833Z ~30 giây; đã khôi phục, dữ liệu không đổi.
- Quyết định: Bước 5 trong .claude/skills/kudo-deploy/SKILL.md dừng nếu releases/$TS không còn, prev-$TS đã tồn tại hoặc có thư mục lồng nhau; không chạy nền, không chạy lại; Bước 6 dùng lệnh chỉ-kiểm-tra.
- Quay lại: không cần (chỉ thêm điều kiện an toàn).

## #10 · 2026-10-15 · Dữ liệu trang công khai lấy qua module riêng; giao diện điện thoại theo đợt có đo trước/sau – Đã chấp nhận
- Trang khán giả/TV đọc qua src/lib/public-tournament.ts (chỉ SELECT cột hiển thị; không SĐT/owner_id). getPlayers đầy đủ chỉ cho chủ giải/super admin.
- Sửa giao diện theo đợt (UI-1, UI-HOTFIX, UI-2…), mỗi đợt đo bằng script Playwright (WebKit + Chromium, 20 kích thước) trước/sau + so ảnh PC/iPad. Ô nhập ≥ 16px chỉ áp dụng điện thoại (< 768px hoặc xoay ngang); iPad giữ 14px.
- Quay lại: revert commit a1bc693 / ac62b3c / 05ad52f; bản cũ còn ở /home/kudo/apps/prev-*.

## #9 · 2026-10-15 · Không dùng GitHub; backup lưu tại máy Mac – Anh An quyết
- Git giữ làm lịch sử phiên bản cục bộ; git push bị chặn trong .claude/settings.json. Repo GitHub cũ (công khai, bản 09/06) giữ nguyên, không cập nhật.
- Backup: scripts/backup-to-mac.sh → /Users/soluckyluke/Appsbox/Antigravityprojects/KudoBilliards_Backups/{vps,local}/<UTC>, giữ 15 bản.

## #8 · 2026-10-15 · Hoãn đổi mật khẩu super admin – Anh An quyết (chấp nhận rủi ro tạm thời)
- Bối cảnh: production vẫn dùng admin123; repo GitHub công khai chứa mật khẩu này.
- Sẵn sàng: backup pre-p0-1-20261015T113620Z + công cụ /home/kudo/tools/set-admin-password.js (anh tự gõ mật khẩu, Claude không thấy).
- Làm lại khi anh đồng ý: 1 lệnh trong Terminal, ~2 phút.

## #7 · 2026-10-15 · Claude Code là công cụ code chính; tài liệu trạng thái nằm trong repo – Đã chấp nhận
- Bối cảnh: Claude Code (trên Mac) không đọc được tài liệu Project trên claude.ai.
- Quyết định: docs/project/01–03 trong repo là bản gốc; Project claude.ai chỉ giữ Instructions + trỏ về đây. Cấu hình Claude Code: CLAUDE.md, .claude/settings.json (chặn đọc secrets, chặn root/deploy cũ), .claude/skills (bắt đầu phiên / deploy / kết thúc phiên).
- Quay lại: xóa .claude/settings.json và .claude/skills; tài liệu vẫn dùng được.

## #6 · 2026-10-15 · Cấu hình Project làm việc với Claude – Đã chấp nhận
- Project Instructions + CLAUDE.md + tài liệu 01–03 + 3 skill. Lý do: không quét lại 2,73 GB mỗi phiên, giữ bối cảnh, deploy có quy trình.

## #5 · 2026-10-15 · Claude truy cập VPS bằng user kudo, không root – Đã chấp nhận
- Khóa ED25519 `claude-kudo-bicup-20261015` tại ~/Appsbox/claude-ssh; SSH bật cho kudo; Network access = All domains (Cowork).
- Quay lại: xóa dòng `claude-kudo-bicup` trong /home/kudo/.ssh/authorized_keys; tắt SSH Access của kudo trong DirectAdmin.

## #4 · 2026-10-15 · App sang user kudo + domain bicup.kudo.net.vn – Đã chấp nhận
- /home/kudo/apps/bicup, PM2 riêng (bicup, 3005), pm2-kudo.service, LiteSpeed proxy. Rollback: docs/KUDO_USER_2026-10-15.md.

## #3 · 2026-10-13 · Phát hành theo thư mục release riêng – Đã chấp nhận
- Build thư mục mới, giữ bản cũ để rollback; không deploy đè (deploy.sh). Chi tiết: docs/DEPLOY_2026-10-13.md.

## #2 · 2026-10-12/13 · SQLite → PostgreSQL – Đã chấp nhận
- Lý do: SaaS nhiều CLB đồng thời. PostgreSQL 13 có sẵn trên VPS (0 đồng). Quay lại: backup SQLite billiards_pre_pg_20261012_111120.db.

## #1 · 2026-10-13 · Database local tách riêng production – Đã chấp nhận
- Local PostgreSQL cổng 5436 (db *_local); script test từ chối DB không phải local.
