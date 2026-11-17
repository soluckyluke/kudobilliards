# 01 · TRẠNG THÁI HIỆN TẠI (handoff) – KudoBilliards / BiCup

> Kết thúc phiên: **17/11/2026, 13:50, giờ Việt Nam** (phiên 16–17/11). Đọc file này, 04_NGHIEP-VU.md và 03_NHAT-KY-QUYET-DINH.md trước khi làm tiếp.
> **ONLINE LÀ BẢN CHUẨN về code và dữ liệu. LOCAL CHỈ LÀ BẢN NHÁP TEST.** Không tự đưa database local lên production.

## 1. Tóm Tắt 30 Giây
- Production https://bicup.kudo.net.vn chạy bản deploy **20261117T050638Z** (hoán đổi 12:40 ngày 17/11) = commit local `a597486`. BUILD_ID `v5kJU0oax5Fsz_1dtwHcH`. PM2 bicup online.
- Đã lên online 17/11 (**PLAYER-FORM**): form "Thêm cơ thủ" giữ nguyên tên/SĐT/hạng khi server báo lỗi; chỉ xóa trắng khi thêm thành công. 1 file: `src/app/components/PlayerManager.tsx`.
- [Đã kiểm chứng sau deploy] business-check VPS **120/120 → 120/120**, không mục nào xấu đi; dữ liệu không đổi; gián đoạn ≈10 giây; 0 trận đang đánh lúc hoán đổi.
- Quy trình mới từ 16/11 (quyết định #20): **Superpowers** + 3 skill kudo-*; chọn chuỗi skill theo cỡ việc – CLAUDE.md mục 0b. Spec Kit không dùng.
- Git local: `601a3f6` (online 30/10) → `a597486` (PLAYER-FORM, = online 17/11) → `2bce9f1` (docs + quy trình). **Chưa push** (đi trước origin 34 commit).
- Giải thật **đang diễn ra**: 8adb3eb5 "Cộng đồng hạng H-I Xuân Phương – Lần 45". Không deploy/restart khi có trận đang đánh (chạy live-check trước).

## 2. Bản Đồ Hệ Thống
| Mục | Giá trị / trạng thái kiểm chứng |
|---|---|
| Code local | /Users/soluckyluke/Appsbox/Antigravityprojects/kudobilliards (HEAD `2bce9f1`) |
| Online | /home/kudo/apps/bicup, user kudo, PM2 bicup, cổng 3005, Node 24.15.0 |
| VPS / SSH | 103.237.144.234:22, user kudo, khóa /Users/soluckyluke/Appsbox/claude-ssh/kudo_bicup_ed25519; known_hosts cùng thư mục. Không dùng root. Chạy ssh trong `bash <<'EOF'` + `ssh -n` khi không gửi stdin |
| Database online | PostgreSQL 13.23, database kudobilliards |
| Database local | PostgreSQL 16, 127.0.0.1:5436/kudobilliards_local; `psql -h /tmp -p 5436 -U kudo_local -d kudobilliards_local` |
| Local web | http://localhost:3005 (cấu hình xem trước: `.claude/launch.json`, tên `bicup-dev`) |
| Kiểm tra trận đang đánh | `ssh … 'cd /home/kudo/apps/bicup && node -' < .claude/skills/kudo-deploy/live-check.js` → `TRAN_DANG_DANH=n` |
| Rollback online | prev-20261117T050638Z (bản ngay trước deploy 17/11). Lệnh: `cd /home/kudo/apps; mv bicup releases/failed-20261117T050638Z && mv prev-20261117T050638Z bicup && pm2 restart bicup --update-env && pm2 save` |
| Bản rollback khác còn giữ | prev-20261030T093451Z, prev-20261017T090402Z, bicup-prev-inline-draw-20261019T1626, bicup-prev-stage2-20261019T1540 (tổng 5 bản) |
| Backup online | /home/kudo/backups/bicup/pre-deploy-20261117T050638Z và 20261116T085712Z (mỗi bản 67 MB, checksum 3/3 OK). **Chỉ nằm trên VPS, chưa có bản sao nơi khác** |
| Mốc business-check | /home/kudo/backups/bicup/business-check/20261117T050638Z-{truoc,sau}.json (120/120 → 120/120) |

## 3. Số Liệu Production (đo lại khi đóng phiên)
[Đã đo] **13:47 ngày 17/11/2026**: users 4 · tournaments 11 (10 đã kết thúc, 1 Đang diễn ra, 0 Đang ghi danh) · player_profiles 401 · players 291 · tables 105 · wildcard_groups 4 · matches 695 · match_audits 8 · vip_requests 0.
- So với 30/10: +2 giải, +177 trận, +42 hồ sơ cơ thủ.
- Giải đang diễn ra: 8adb3eb5 "Lần 45"; 0 trận đang đánh lúc 13:47 (16/11 lúc 15:5x có 7 trận).
- PM2: online, restarts=1 (do lần deploy 17/11). VPS khởi động lại **10:41 ngày 15/11** (chưa rõ nguyên nhân), app tự bật lại.
- Quota user kudo: **4.887 MB / mềm 11.120 MB / cứng 12.232 MB** (mức mềm đã được nới, trước là 5.120 MB). Ổ đĩa còn 33 GB / 96 GB.

## 4. Đã Xong (phiên 16–17/11)
- **PLAYER-FORM (online 17/11):** nguyên nhân gốc – React 19 `<form action>` tự xóa form sau mỗi action kể cả khi lỗi → đổi sang `onSubmit` + `preventDefault`, đọc FormData trước khi khóa ô, chỉ `reset()` khi thành công. Thông báo lỗi vẫn là `alert()` như cũ.
  - Local (16/11): lỗi "Đã đủ 1/1" giữ 3 ô; nâng số tối đa rồi gửi lại thành công (1/3→2/3) và xóa form; tên toàn dấu cách → "Vui lòng nhập tên", giữ SĐT/hạng; tên trống bị trình duyệt chặn. tsc, eslint, check-postgres-awaits, build đều qua.
  - Production (17/11): 3 trang 200 · API 401/405 · có CSP, không X-Powered-By · dữ liệu không đổi · sha256 file = local · business-check 120/120. **Chưa bấm thử form trên production** (cần tài khoản CLB).
- **P0-6a:** backup tay 16/11 `20261116T085712Z` + backup trước deploy 17/11. Checksum OK.
- **Quy trình (#20):** CLAUDE.md mục 0b; sửa `kudo-deploy` (Bước 0 thêm live-check + quota; Bước 1 = chép bản online + ghi đè đúng file đã đổi) và `kudo-bat-dau-phien` (backup mới nhất theo thời gian, quota, giờ VPS khởi động, trận đang đánh); thêm `live-check.js`. **Bước 1 mới đã chạy thật 17/11:** release chỉ khác bản online đúng 1 file [Đã đo].
- **Lộ trình:** 02 mục 7 – thứ tự làm tiếp sau rà soát 16/11.
- **Git:** 2 commit `a597486` (code) và `2bce9f1` (docs/quy trình).

## 5. Đang Dở / Điểm Dừng
- Không có thao tác deploy/sửa code dở dang.
- **Local ↔ online:** code khớp, trừ `next.config.ts` (dòng `allowedDevOrigins` chỉ cho dev, chưa commit, **KHÔNG đưa lên online**). Online không còn các file rác macOS `._*`.
- Chưa commit: thay đổi docs khi đóng phiên 17/11 (01, 02, 03, CLAUDE.md); `next.config.ts`; `ecosystem.config.cjs`, `scripts/debug-bye.js`, `scripts/simulate-all-modes.js` (cố ý để ngoài từ 30/10).
- Dev server local (cổng 3005) và PostgreSQL local có thể vẫn đang chạy.
- Dữ liệu test chỉ ở database local: tài khoản `playerform1116@local.test` (CLB Test PlayerForm); giải "Test UX T4" đã chuyển sang tài khoản này, số tối đa 16→3, 2 cơ thủ test; cùng dữ liệu test cũ từ 30/10.

## 6. Việc Tiếp Theo (chi tiết ở 02 mục 7)
1. **P0-6b + QUOTA (Vừa):** backup tự động hằng ngày, bản sao ngoài VPS, tự dọn bản cũ. Bắt đầu bằng brainstorming: chọn nơi lưu bản sao. Kèm xin duyệt dọn 3 bản rollback cũ (17/10 và 2 bản 19/10).
2. **P1-3 (Vừa):** nền test nhanh cho logic thuần (đề xuất `node --test` – [Giả định] chưa thử), để làm TDD trước SAAS-1.
3. **SAAS-1 + FIX-3 (Lớn):** cần P0-2 (Telegram webhook) trước phần nhắc gia hạn.
4. **UI-2:** trang khán giả trên điện thoại.
5. Anh An tự thử khi tiện: **PLAYER-FORM-PROD** (thêm cơ thủ vào giải đã đủ số → 3 ô giữ nguyên) và **FORM-UX-PROD** (form tạo giải, chọn hạng K→H → chỉ 2 ô đỏ, dữ liệu giữ nguyên).

## 7. Rủi Ro / Giới Hạn
- **Backup chỉ ở 1 nơi (VPS)** và chỉ chạy tay; VPS hỏng là mất cả app lẫn backup → P0-6b.
- VPS khởi động lại 15/11 chưa rõ nguyên nhân.
- Log PM2 có lỗi "Failed to find Server Action / Server Reference ID" (thấy 25/10 và 16/11, trước deploy 17/11) – chưa điều tra; sau mỗi deploy, tab cũ của người dùng có thể gặp lỗi này cho tới khi tải lại trang [Giả định].
- business-check.js: kiểm tra nhãn trang chủ dùng `indexOf(tên giải)` → FAIL nhầm khi tên giải là tiền tố tên giải khác (local 145/146; VPS không gặp).
- **Bảo mật:** cảnh báo audit 15–16/10 (mật khẩu mặc định, dependency, CSP, rate limit, HSTS) chưa tái kiểm tra.
- GitHub: main local đi trước origin 34 commit, chưa push.
- Giữ .env*, backup/, data/, .local/ ngoài Git.

## 8. Cần Chủ Dự Án Quyết
- P0-6b: nơi lưu bản sao backup ngoài VPS (sẽ trình phương án đầu phiên sau).
- Dọn 3 bản rollback cũ trên VPS (giữ 2 bản gần nhất theo quy trình).
- OLD-DRAFT-EDIT: giải "Đang ghi danh" tạo trước 16/10 thiếu trường không lưu được nếu chỉ đổi tên – giữ nguyên hay nới server.
- Lỗi thêm cơ thủ: giữ `alert()` hay đổi thành chữ đỏ ngay trong form (đổi giao diện, cần duyệt riêng).
- P0-1 mật khẩu admin (đang hoãn); có push GitHub không; có commit `ecosystem.config.cjs` + 2 script thử nghiệm không.

## 9. Tín Hiệu Hướng Mới
- Anh An ưu tiên: dự án tốt hơn, nhanh hơn, ít lỗi, ít tốn tài nguyên → đã chọn Superpowers; Spec Kit để dành khi làm module mới hoàn toàn.
- Quan tâm trải nghiệm trên điện thoại/iPad thật → UI-2.
- Khảo sát tính tiền giờ bàn / KiotViet vẫn chưa triển khai.
