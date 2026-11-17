# 03 · NHẬT KÝ QUYẾT ĐỊNH – KudoBilliards / BiCup

> BẢN GỐC. Mới nhất ở trên. Ghi: bối cảnh (số liệu) · quyết định · lý do · cách quay lại. Trạng thái: Đề xuất / Đã chấp nhận / Thay thế bởi #n.

## #21 · 2026-11-17 · Deploy PLAYER-FORM; backup tay trước khi có backup tự động – Đã chấp nhận, đã deploy
- Bối cảnh: form "Thêm cơ thủ" tự xóa tên/SĐT/hạng khi server báo lỗi (cùng nguyên nhân React 19 `<form action>` như #19). Backup mới nhất đã 17 ngày, +170 trận chưa có backup.
- Quyết định (anh An duyệt "OK backup", "OK PLAYER-FORM", "OK deploy"): backup tay 16/11 (`20261116T085712Z`); sửa 1 file `PlayerManager.tsx` sang `onSubmit` + `preventDefault`, chỉ xóa form khi thành công, giữ `alert()` (không đổi giao diện); deploy 17/11 lúc 0 trận đang đánh.
- Cách deploy: lần đầu dùng Bước 1 mới của kudo-deploy (#20) – release = bản online + đúng 1 file. [Đã đo] release chỉ khác bản online 1 file.
- Kết quả: hoán đổi 12:40 ngày 17/11, gián đoạn ≈10 giây; business-check 120/120 trước và sau; dữ liệu không đổi. Git `a597486`. Quay lại: lệnh rollback trong 01 mục 2 (prev-20261117T050638Z), không đụng database.
- Còn mở: đổi `alert()` thành lỗi hiện trong form (cần duyệt riêng); P0-6b backup tự động + bản sao ngoài VPS.

## #20 · 2026-11-16 · Dùng Superpowers làm quy trình code chính; chưa dùng Spec Kit – Đã chấp nhận
- Bối cảnh: anh An muốn dự án tốt hơn, nhanh hơn, ít lỗi, ít tốn tài nguyên; hỏi về github/spec-kit (v1.4.0) và obra/superpowers (v7.0.2, đã cài sẵn dạng plugin).
- Quyết định: Superpowers + 3 skill kudo-* là bộ chính. Chọn chuỗi skill theo cỡ việc Nhỏ/Vừa/Lớn (CLAUDE.md mục 0b). Spec Kit chưa cài – trùng bước lên kế hoạch, sinh nhiều tài liệu tiếng Anh, tạo thêm nguồn quy tắc thứ hai; xem lại khi làm module mới hoàn toàn.
- Điều chỉnh riêng so với mặc định Superpowers: tiếng Việt; không worktree; không tự commit; không dùng subagent trừ khi anh An yêu cầu; bản thiết kế/kế hoạch chỉ cho việc Lớn (docs/superpowers/); TDD bắt buộc cho logic và server action, giao diện kiểm bằng Playwright + business-check.
- Sửa quy trình kèm theo (chỉ file local, không chạm production):
  - kudo-deploy Bước 1 đang rsync cả thư mục local, **trái quyết định #19** → đổi thành "chép bản online + ghi đè đúng file đã đổi". Thêm Bước 0: không deploy khi có trận đang đánh, kiểm tra quota, chặn đưa dòng allowedDevOrigins/docs lên online.
  - kudo-bat-dau-phien: lệnh cũ lấy backup "mới nhất" theo tên nên trả sai (ra pre-tournament-meta-20261016 thay vì pre-deploy-20261030) → sắp theo thời gian; thêm quota, thời điểm VPS khởi động, số trận đang đánh.
  - Thêm .claude/skills/kudo-deploy/live-check.js (chỉ đọc, giao dịch READ ONLY). [Đã kiểm chứng 16/11] chạy trên VPS ra TRAN_DANG_DANH=7, giải Lần 45 Đang diễn ra.
- Lộ trình: thứ tự làm tiếp ở 02 mục 7. Quay lại: bỏ mục 0b trong CLAUDE.md và hoàn tác 2 file skill bằng git diff (chưa commit).

## #19 · 2026-10-30 · Deploy FORM-UX + Hạng A–K + danh sách cơ thủ mobile; dọn quota – Đã chấp nhận, đã deploy
- Bối cảnh: form tạo giải tô đỏ nhầm 3 ô và **tự xóa toàn bộ dữ liệu khi báo lỗi** (React 19 `<form action>`); "Hạng H, I" dễ hiểu nhầm; danh sách cơ thủ 20/trang khó xem trên điện thoại. Có giải thật đang ghi danh (86dfef48, 19 cơ thủ).
- Quyết định (anh An duyệt): form dùng onSubmit + kiểm tra theo từng ô ({field, message}), báo mọi lỗi cùng lúc, bỏ kiểm tra của trình duyệt; hiển thị "Hạng A–K" (trùng hạng "Hạng H"); <1024px hiện toàn bộ danh sách, ≥1024px phân trang (CSS, không đo màn hình). Không sửa luồng ghi danh/PlayerManager, actions.ts, database.
- Cách deploy: chép bản online đang chạy rồi chỉ ghi đè 8 file đã đổi (sau khi kiểm chứng baseline khớp 100% online) — không rsync cả thư mục làm việc, để không đẩy docs/script/cấu hình local lên.
- Quota hết grace chặn ghi file → anh An duyệt xóa 3 bản rollback cũ 16–17/10 (~2 GB). Giữ prev-20261017T090402Z, 2 bản 19/10 và prev-20261030T093451Z.
- Kết quả: gián đoạn ≈1,4 giây; business-check 102/102; số cơ thủ không đổi. Git: `94e5466` (baseline = online 20/10), `601a3f6` (thay đổi 30/10), chưa push. Quay lại: lệnh rollback trong 01 mục "Deploy 30/10/2026".
- Còn mở: giải cũ "Đang ghi danh" thiếu trường FEAT-2 không lưu được nếu chỉ đổi tên (có từ 16/10) – anh An chọn giữ nguyên hay nới server; form "Thêm cơ thủ" cũng tự xóa khi báo lỗi – để sau khi giải hiện tại hết ghi danh.

## #18 · 2026-10-20 · Online là nguồn chuẩn; local chỉ test – Đã chấp nhận, đã đồng bộ
- Chủ dự án xác nhận: bản online tại https://bicup.kudo.net.vn mới là bản chuẩn về **code và data**; local chỉ là bản nháp thử nghiệm. Không tự ghi database local lên production.
- Thực hiện một chiều online → local: backup source/dữ liệu local trước, đọc snapshot PostgreSQL nhất quán từ VPS, khôi phục thử trong database tạm local, đối chiếu đủ bảng/cột/dữ liệu rồi mới chuyển sang dùng.
- [Đã kiểm chứng] Source ứng dụng/script/asset/config khớp 103 file từng byte (không tính metadata macOS); 11 bảng khớp snapshot lúc **00:11:34 ngày 20/10, giờ Việt Nam**. Build PASS, business-check localhost 93/93 PASS lúc 00:15.
- Giữ kết nối database/phiên đăng nhập local riêng; tắt Telegram thật trong môi trường dev. Tài khoản và mật khẩu người dùng lấy nguyên theo database online, không reset.
- Bản nháp cũ (giữ dữ liệu form khi lỗi, điều chỉnh số bàn, demo và công cụ test/overlay chưa có trên online) được bảo toàn trong backup, không trộn vào nguồn chuẩn. Không tự coi các chức năng này đã deploy.
- Backup và quay lại: backup/sync-from-online-20261020T0009/ có local-source-before.tar.gz, local-before.dump, online-source.tar.gz, online.dump, checksum và SYNC-REPORT.md; database local cũ giữ dưới tên kudobilliards_pre_sync_20261020_local. Chỉ hoàn tác local khi có yêu cầu, tuyệt đối không restore bản nháp vào production.
- Đóng phiên: chỉ sửa ghi chép local; không deploy thêm, không sửa code/data hoặc restart VPS. Dữ liệu snapshot không phải dữ liệu realtime; đo lại trước phiên vận hành tiếp.

## #17 · 2026-10-19 · Sắp cặp độc lập chặng 2; thao tác ngay trên sơ đồ – Đã chấp nhận, đã deploy
- Yêu cầu: sau khi xác định Top 16 (và hỗ trợ Top 8), BTC giữ nguyên cách sắp cặp, xáo lại với hạt giống riêng, hoặc đổi vị trí thủ công. Người dùng sau đó yêu cầu bỏ popup chọn chế độ.
- Quyết định giao diện cuối: không thao tác thì giữ nguyên; một nút Xáo trộn áp dụng ngay; kéo thả một cơ thủ lên người khác đổi đúng hai vị trí trên nhánh hiện tại. Hạt giống riêng nằm trong Danh sách cơ thủ, không ghi đè seed ban đầu.
- Bảo toàn: chỉ đổi vòng đầu phase=knockout, giữ kết quả/ID/liên kết chặng 1. Server kiểm tra quyền, khóa transaction, đối chiếu vị trí/revision, ghi knockout_draw_audits. Khóa khi chặng 2 có dữ liệu thi đấu; giải hoàn tất không được sắp lại.
- Xáo trộn bảo vệ hạt giống; BTC kéo thả có thể cố ý ghép hai hạt giống với cảnh báo không chặn, không popup xác nhận.
- [Đã kiểm chứng trước deploy] Top 16 (32 người, 0/4 Wild Card), Top 8 (24 người), 300 preview mỗi lượt bộ test, hai BTC đồng thời, khóa sau start và thi đấu hết giải; Playwright desktop/mobile. Touch vật lý chưa test.
- Online build EH32L94vXrPbpLgwVsPnk; business-check VPS 93/93. Khi deploy, fingerprint các trận giải thật trước/sau trùng khớp, không tự đổi cặp đấu thật. Không nhầm trạng thái lúc deploy với snapshot đã kết thúc giải đầu ngày 20/10.
- Quay lại code: /home/kudo/apps/bicup-prev-inline-draw-20261019T1626; backup bổ sung: /home/kudo/backups/bicup/pre-inline-draw-20261019T1626; full trước đó: pre-stage2-20261019T1540. Không rollback database production theo code vì có thể mất kết quả mới.
- Chi tiết: docs/STAGE2_DRAW_2026-10-19.md. Các công cụ test/overlay trước sync nằm trong archive local theo #18, không tự đưa lại vào source chuẩn.

## #16 · 2026-10-17 · Deploy MATCH-SAFETY + RESPONSIVE + TOURNAMENT-EDITOR – Đã triển khai
- Chủ CLB được sửa tên, ảnh đại diện, lịch, địa điểm và thông tin thi đấu; đợt triển khai đầu khóa thể lệ sau khi có sơ đồ.
- **Bổ sung theo source online đồng bộ 20/10:** updateTournamentInfo hiện cho đổi thể lệ/suất Wild Card khi đã có sơ đồ nhưng chưa có trận playing hoặc người thắng ở trận không phải BYE; khi thay đổi sẽ tạo lại sơ đồ. Đã có trận thật thì khóa. Xem điều kiện chính xác ở 04_NGHIEP-VU.md mục 1; không dùng mô tả khóa cũ để sửa ngược code.
- Bổ sung chặn tỉ số hòa/chọn sai người thắng, thiếu cơ thủ, sửa vòng loại sau khi đã sinh nhánh; dọn nhánh phụ thuộc tuần tự và đồng bộ Elo/bàn. Chưa coi toàn bộ audit FIX-2 đã đóng nếu chưa test đủ S1–S17.
- Deploy 20261017T090402Z: build VPS PASS, PM2 online, dữ liệu không giảm, business-check 93/93; backup pre-deploy-20261017T090402Z checksum OK. Đây là lịch sử 17/10, không phải bản deploy gần nhất.

## #15 · 2026-10-17 · Quản lý mật khẩu CLB, Super Admin Reset MK & Tối ưu bố cục chi tiết giải – Đã chấp nhận (Online 20261017T080532Z)
- Bối cảnh:
  1. CLB chưa có chỗ tự đổi mật khẩu trên giao diện; Super Admin chưa có nút reset mật khẩu trực quan cho user CLB trong `/admin`.
  2. Trang chi tiết giải (`/tournament/[id]/view`): cột Thông tin chi tiết và Danh sách cơ thủ bị lệch chiều cao đáy khi danh sách dài; độ rộng label không cố định khiến các giá trị không thẳng hàng dọc; màu chữ lịch/địa điểm bị mờ khó đọc.
  3. Lỗi runtime `cookieStore.delete` trong `getCurrentUser()` do Next.js 16 cấm sửa cookie trong Server Component rendering.
  4. Quota ổ cứng của user `kudo` trên VPS chạm trần 5.5GB (100%) do 4 thư mục `prev-*` cũ (~678MB/bản).
- Quyết định:
  1. Bổ sung `ChangePasswordForm.tsx` ở `/dashboard/profile#doi-mat-khau` và nút "Đổi Mật Khẩu" trên topbar `/dashboard`.
  2. Bổ sung `ResetPasswordButton.tsx` trong `/admin` với chức năng tạo mật khẩu ngẫu nhiên (`Kudo@...`), sao chép 1-click, có guard bảo vệ không reset nhầm tài khoản Super Admin.
  3. Xóa lệnh `cookieStore.delete` trong Server Component `getCurrentUser()`.
  4. Sửa `PublicTournamentOverview.tsx`: dùng CSS Grid `170px 1fr` cho các dòng info để giá trị thẳng hàng tuyệt đối; `alignItems: 'stretch'` ở parent grid để 2 cột luôn bằng chiều cao đáy; đổi màu chữ lịch/địa điểm sang `#94a3b8` đồng bộ.
  5. Xóa 2 thư mục `prev-*` cũ nhất theo sự đồng ý của anh An, giải phóng ~2.3GB Disk Quota trên VPS.
- Kết quả kiểm chứng: Deploy thành công bản `20261017T080532Z`, PM2 online, fingerprint 97/97 file khớp 100%, business-check 93/93 PASS (0 FAIL, sửa được cả lỗi thiếu nhãn hạng cũ).
- Quay lại: Rollback 1 lệnh về `prev-20261017T080532Z`.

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
