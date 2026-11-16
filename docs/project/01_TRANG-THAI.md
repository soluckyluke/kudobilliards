# 01 · TRẠNG THÁI HIỆN TẠI (handoff) – KudoBilliards / BiCup

> Kết thúc phiên: **30/10/2026, 16:45, giờ Việt Nam**. Đọc file này, 04_NGHIEP-VU.md và 03_NHAT-KY-QUYET-DINH.md trước khi làm tiếp.
> **ONLINE LÀ BẢN CHUẨN về code và dữ liệu. LOCAL CHỈ LÀ BẢN NHÁP TEST.** Không tự đưa database local lên production.

## 1. Tóm Tắt 30 Giây
- Production https://bicup.kudo.net.vn chạy bản deploy **20261030T093451Z** (hoán đổi 16:37 ngày 30/10) = commit local `601a3f6`. BUILD_ID `jSBxXcUiWIVBUA1VfKIU5`. PM2 bicup online.
- Đã lên online 30/10 (**FORM-UX**): form tạo/sửa giải báo lỗi đúng ô, báo mọi lỗi cùng lúc, **không còn xóa trắng dữ liệu khi lỗi**; chú thích "A là hạng cao nhất, K là hạng thấp nhất"; hiển thị **"Hạng A–K"** (trùng hạng "Hạng H"); trang khán giả <1024px hiện toàn bộ cơ thủ, ≥1024px phân trang 20/trang.
- [Đã kiểm chứng sau deploy] business-check VPS **102/102 PASS**, dữ liệu không đổi, giải đang ghi danh "Lần 44" 19→19 cơ thủ, gián đoạn đo được ≈1,4 giây.
- Git local: `94e5466` (baseline = online 20/10, đã kiểm chứng khớp 100% sha256) → `601a3f6` (thay đổi 30/10). **Chưa push.**
- Đang có **giải thật ghi danh** (86dfef48 "Cộng đồng hạng H-I Xuân Phương – Lần 44"). Không sửa luồng ghi danh cho tới khi hết ghi danh.

## 2. Bản Đồ Hệ Thống
| Mục | Giá trị / trạng thái kiểm chứng |
|---|---|
| Code local | /Users/soluckyluke/Appsbox/Antigravityprojects/kudobilliards (HEAD `601a3f6`) |
| Online | /home/kudo/apps/bicup, user kudo, PM2 bicup, cổng 3005, Node 24.15.0 |
| VPS / SSH | 103.237.144.234:22, user kudo, khóa /Users/soluckyluke/Appsbox/claude-ssh/kudo_bicup_ed25519; known_hosts cùng thư mục. Không dùng root. Lưu ý: chạy ssh trong `bash <<'EOF'` + `ssh -n` (zsh không tách biến $SSHO; ssh nuốt stdin heredoc) |
| Database online | PostgreSQL 13.23, database kudobilliards |
| Database local | PostgreSQL 16, 127.0.0.1:5436/kudobilliards_local; đọc/ghi nhanh: `psql -h /tmp -p 5436 -U kudo_local -d kudobilliards_local` |
| Local web | http://localhost:3005; xem bằng điện thoại cùng wifi: http://192.168.1.16:3005 (cần dòng allowedDevOrigins – xem mục 5) |
| Rollback online | prev-20261030T093451Z (bản ngay trước deploy 30/10). Lệnh: `cd /home/kudo/apps; mv bicup releases/failed-20261030T093451Z && mv prev-20261030T093451Z bicup && pm2 restart bicup --update-env && pm2 save` |
| Bản rollback khác còn giữ | prev-20261017T090402Z, bicup-prev-inline-draw-20261019T1626, bicup-prev-stage2-20261019T1540 |
| Backup online | /home/kudo/backups/bicup/pre-deploy-20261030T093451Z (database.dump, project.tar.gz, runtime.tar.gz, checksum OK) + 22 bản cũ |
| Backup local | /Users/soluckyluke/Appsbox/Antigravityprojects/KudoBilliards_Backups/local/20261030T090203Z/ (source.tar.gz 17 MB + git-history.bundle, trước khi commit) |
| Mốc business-check | /home/kudo/backups/bicup/business-check/20261030T093451Z-{truoc,sau}.json (100/102 → 102/102) |

## 3. Số Liệu Production (đo lại khi đóng phiên)
[Đã đo] **16:43:32 ngày 30/10/2026**: users 4 · tournaments 9 (8 đã kết thúc, 1 Đang ghi danh) · player_profiles 359 · players 231 (gồm BYE; 223 cơ thủ thật lúc 16:39) · tables 86 · wildcard_groups 4 · matches 518 · match_audits 8 · vip_requests 0.
- Giải đang ghi danh: 86dfef48 "Lần 44", 19/32 cơ thủ, 9 Bi · Hạng H–I · 2 mạng đến Top 8 · Thắng phá · Chạm 7 (đo 16:39).
- Quota user kudo: **4.069 MB / soft 5.120 MB / hard 5.632 MB**.

## 4. Đã Xong
- **FORM-UX (online 30/10):** 8 file – CompetitionFields.tsx, CreateTournamentForm.tsx, ScheduleVenueFields.tsx, ScheduleEditor.tsx, PublicTournamentOverview.tsx, globals.css, tournament-meta.ts, scripts/business-check.js. Không đổi database, actions.ts, PlayerManager.
  - Local Playwright: T1–T5 đạt (hạng K→H chỉ 2 ô đỏ, giữ 10/10 ô dữ liệu; 3 ô trống đỏ cùng lúc; tạo giải hiện "Hạng A–K"; form sửa giải báo lỗi đúng ô và lưu được). Danh sách cơ thủ: 375/768/1023px hiện 39/39, 1024/1440px 20/trang, từ trang 2 thu về 375px hiện đủ, tìm kiếm đúng cả 2 chế độ.
  - Production: trang khán giả 375px hiện đủ, 1440px phân trang; bản build có đúng chuỗi code mới. **Form tạo giải chưa test trên production** (cần tài khoản CLB).
- **Deploy an toàn:** baseline `94e5466` khớp 100% 101 file code online (sha256); bản deploy = chép online + ghi đè đúng 8 file; giữ nguyên scripts thử nghiệm/ecosystem/docs online.
- **Dọn quota:** VPS đã hết grace, ghi file bị chặn (`Disk quota exceeded`); anh An duyệt xóa 3 bản rollback 16–17/10 → 5.344 MB xuống 3.312 MB, ghi lại được.
- **Git:** 2 commit local chia lớp (baseline online / thay đổi 30/10). Không commit docs, CLAUDE.md, ecosystem.config.cjs, 2 script thử nghiệm, next.config.ts dev.

## 5. Đang Dở / Điểm Dừng
- Không có thao tác deploy/sửa code dở dang.
- **Local ≠ online ở 1 chỗ:** next.config.ts có dòng `allowedDevOrigins: ['192.168.1.16']` (chỉ để xem dev server bằng điện thoại; chưa commit; **KHÔNG đưa lên online**, gỡ trước deploy). Ngoài ra code local (HEAD) = online.
- Docs 01–04 + CLAUDE.md sửa local, chưa commit.
- Dev server local (cổng 3005) và PostgreSQL local có thể vẫn đang chạy từ phiên này.
- Dữ liệu test chỉ ở database local: tài khoản `uxtest…@local.test` (CLB Test UX), giải "Test UX T4", "Test UX V2-T5", "Giai cu T6" (3 cơ thủ, các trường FEAT-2 = NULL).

## 6. Việc Tiếp Theo
1. **FORM-UX-PROD:** anh An đăng nhập production, mở form tạo giải, chọn hạng K→H, bấm Tạo → đúng là chỉ 2 ô hạng đỏ, dữ liệu giữ nguyên (không cần tạo giải thật).
2. **PLAYER-FORM (sau khi giải Lần 44 hết ghi danh):** form "Thêm cơ thủ" (PlayerManager.tsx:114) cũng tự xóa dữ liệu khi server báo lỗi – sửa giống FORM-UX. Mức ảnh hưởng: trung bình–cao.
3. **OLD-DRAFT-EDIT:** giải "Đang ghi danh" tạo trước 16/10 (thiếu số cơ thủ/nội dung/lịch) không lưu được nếu chỉ đổi tên – có từ 16/10. Anh An chọn: giữ (BTC điền bổ sung) hay nới server.
4. **QUOTA:** lên lịch dọn định kỳ (22 backup ~1,4 GB, 4 bản rollback); mỗi deploy thêm ≈770 MB.
5. Backlog cũ: SAAS-1, UI-2/UI-3, FIX-2, P0-2/P0-3/P0-6 (xem 02).

## 7. Rủi Ro / Giới Hạn
- **Quota:** từ khi hết grace (trước 30/10) tới 16:3x 30/10, mọi ghi file của user kudo bị chặn → có thể đã lỗi tải ảnh giải, log PM2 [Giả định, chưa kiểm tra log ứng dụng]. Hiện 4.069 MB, còn ~1 GB tới soft limit (≈1 lần deploy).
- business-check.js: kiểm tra nhãn trang chủ dùng `indexOf(tên giải)` → báo FAIL nhầm khi tên giải này là tiền tố tên giải khác (gặp trên local). 4 lỗi lint `require()` có sẵn.
- Log PM2 có lỗi "Server Reference ID … Received x" từ 25/10 (yêu cầu server action rác từ ngoài) – có trước deploy, chưa điều tra.
- **Bảo mật:** cảnh báo audit 15–16/10 (mật khẩu mặc định, dependency, CSP, rate limit, HSTS) chưa tái kiểm tra.
- GitHub: main local đi trước origin 32 commit, chưa push.
- Giữ .env*, backup/, data/, .local/ ngoài Git; thư mục backup/ bị chặn đọc theo .claude/settings.json.

## 8. Cần Chủ Dự Án Quyết
- OLD-DRAFT-EDIT: giữ nguyên hay nới server cho giải cũ thiếu trường (mục 6.3).
- Có commit docs 01–04 (+ CLAUDE.md) vào Git local không. Gợi ý: `docs(handoff): ket thuc phien 30-10 – deploy FORM-UX`. Có push GitHub không.
- Có dọn thêm backup/rollback cũ trên VPS và xóa dữ liệu test local không.

## 9. Tín Hiệu Hướng Mới
- Anh An quan tâm trải nghiệm trên điện thoại/iPad thật (xem qua wifi nhà) → ưu tiên UI-2 (trang khán giả điện thoại) sau khi giải hiện tại xong.
- Khảo sát tính tiền giờ bàn / KiotViet vẫn chưa triển khai.
