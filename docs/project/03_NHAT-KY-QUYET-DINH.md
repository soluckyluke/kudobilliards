# 03 · NHẬT KÝ QUYẾT ĐỊNH – KudoBilliards / BiCup

> BẢN GỐC. Mới nhất ở trên. Ghi: bối cảnh (số liệu) · quyết định · lý do · cách quay lại. Trạng thái: Đề xuất / Đã chấp nhận / Thay thế bởi #n.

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
