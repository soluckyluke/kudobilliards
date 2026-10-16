# 01 · TRẠNG THÁI HIỆN TẠI (handoff) – KudoBilliards / BiCup

> Cập nhật: 2026-10-16 16:22 (sau deploy FEAT-2 + UI-COMPACT) · BẢN GỐC (Claude Code + Cowork cùng đọc/ghi). Ghi đè khi kết thúc phiên.
> **Đọc kèm `docs/project/04_NGHIEP-VU.md` trước mọi việc** (CLAUDE.md mục 0).

## 1. Tóm tắt 30 giây
- Sản phẩm: web app tổ chức giải billiards cho CLB/BTC, hướng SaaS. Online: https://bicup.kudo.net.vn – có người dùng thật.
- **Online đang chạy:** nguồn local `ad8f1db`, deploy `20261016T091622Z`. PM2 `bicup` online, restart 7.
- **Local = online về mã ứng dụng:** FEAT-2 (6a84c08) + UI-COMPACT (d01af31) + business-check đã deploy. Fingerprint 95/95 file khớp; file local thứ 96 là `src/.DS_Store` bị loại đúng chủ đích.
- Việc kế tiếp: anh An kiểm tra FEAT-2 trên online; sau đó ưu tiên vá Next.js và khóa thao tác cơ thủ theo trạng thái giải.

## 2. Bản đồ hệ thống
| Mục | Giá trị |
|---|---|
| Code local | /Users/soluckyluke/Appsbox/Antigravityprojects/kudobilliards (git main, không push) |
| Khóa SSH Claude | /Users/soluckyluke/Appsbox/claude-ssh/kudo_bicup_ed25519 (+ known_hosts) |
| VPS | 103.237.144.234 · AlmaLinux 9.7 · ổ XFS có reflink (bản sao node_modules dùng chung khối – du báo to hơn thực tế) |
| App online | /home/kudo/apps/bicup · PM2 `bicup` · cổng 3005 · Node 24.15.0 |
| Bản cũ để rollback | prev-20261016T091622Z (bản ngay trước deploy) · prev-20261016T035634Z · prev-20261016T031044Z · prev-20261015T175833Z – 4 bản; chờ anh duyệt xóa bản cũ nhất |
| DB production | PostgreSQL 13.23, db kudobilliards, user kudo_app (chủ 9 bảng + quyền CREATE schema public – Cowork kiểm 16/10) |
| DB local | PostgreSQL 16, cổng 5436, db kudobilliards_local (9 giải), đã có cột FEAT-1 + FEAT-2. Superuser `kudo_local` chỉ qua socket `-h /tmp` |
| Server dev của anh An | `next dev` cổng 3005 trên Mac – đang phản hồi HTTP 200; sao chép DB phải dùng pg_dump (không dùng TEMPLATE) |
| Backup production | scripts/backup-kudo-project.sh → /home/kudo/backups/bicup/<tên>; mới nhất pre-deploy-20261016T091622Z, checksum OK |
| Backup về Mac | `bash scripts/backup-to-mac.sh` → KudoBilliards_Backups/{vps,local}/<UTC> |
| Kiểm tra nghiệp vụ | `node scripts/business-check.js <URL>` (chỉ đọc). Kết quả production lưu /home/kudo/backups/bicup/business-check/ |
| Báo cáo | AUDIT-2026-10-15.md · RESPONSIVE-2026-10-15.md · 04_NGHIEP-VU.md · ảnh/số đo trong output/ (git bỏ qua) |

## 3. Số liệu production (16/10/2026 16:18, database-status – [Đã đo])
users 4 · tournaments 8 · player_profiles 314 · players 188 · tables 76 · wildcard_groups 4 · matches 399 · match_audits 6 · vip_requests 0.
Giảm 10 → 8 giải sáng 16/10 là **do anh An xóa 2 giải demo** (04_NGHIEP-VU mục 7.0) – không phải sự cố.

## 4. Đã xong (15–16/10/2026)
- **UI-COMPACT** (d01af31, ONLINE 16/10): giao diện điện thoại gọn (chỉ < 640px). [Đã đo] vùng nội dung ở 375px 63–89% → 91,5–96,8% (danh sách cơ thủ 83% – phía phải là ô hạt giống/nút xóa); mốc "Thời gian diễn ra" 682→581px, hàng cơ thủ đầu 1515→1264px, dashboard 477→408px, trận đầu 1422→1201px; 0/120 lượt đo UI-1 xấu đi. Playwright online 390×844: không vỡ bố cục, console 0 lỗi/0 cảnh báo.
- **FEAT-2** (6a84c08, ONLINE 16/10): thứ trong lịch (T3 / Thứ Ba, đúng giờ VN), "Đơn vị tổ chức", số cơ thủ tối đa (chặn vượt khi thêm tay/nhập danh sách), nội dung thi đấu (môn · phân hạng · luật phá · chạm), nút "Sửa thông tin giải" (nội dung khóa khi đã bắt đầu). Migration +6 cột đã chạy. Deploy `20261016T091622Z`: build VPS đạt; dữ liệu không giảm; business-check 68/69 → 92/93, không mục PASS→FAIL (1 FAIL là phép dò nhãn cũ, trang thực tế hiển thị đúng).
- **Quy trình chống sai** (5d370ed; quyết định #12): 04_NGHIEP-VU.md (6 quyết định đã chốt 16/10 – e97ee7b), CLAUDE.md mục 0, scripts/business-check.js (chỉ đọc; trên bản lỗi cũ bắt được 5 mục FAIL), skill kudo-deploy có bảng "NGƯỜI DÙNG SẼ THẤY GÌ KHÁC" + business-check Bước 0/6.
- **HOTFIX-GHIDANH** (56d9de2, deploy 20261016T035634Z – ONLINE): trang chủ hiện lại giải "Đang ghi danh"; nhãn trạng thái tiếng Việt thống nhất; trang CLB 3 ô đếm. A26 trong AUDIT là phân loại sai.
- Online từ trước: **FEAT-1** (924fd48 – lịch + địa điểm, nhiều cơ sở) · **UI-HOTFIX** (05ad52f – cột Hạng trên điện thoại) · **UI-1** (ac62b3c) · **FIX-1** (a1bc693 – ẩn SĐT trang công khai).
- Dọn VPS: đã xóa 2 thư mục prev cũ (anh duyệt).

## 5. Đang dở dang
- Giải cũ chưa có nội dung FEAT-2: chủ giải cần mở "Sửa thông tin giải" và điền số tối đa, môn, phân hạng, luật phá.
- P0: Next.js 16.3.3 đang bị `npm audit` đánh dấu critical; cần nâng bản vá và chạy hồi quy trước deploy tiếp.
- Toàn bộ lint chưa sạch: 78 lỗi, 8 cảnh báo; build/TypeScript vẫn đạt.

## 6. Việc tiếp theo (theo thứ tự)
1. Anh An kiểm tra FEAT-2 + UI-COMPACT trên online và điền nội dung cho giải 515c58c3 (Đang ghi danh).
2. **P0 bảo mật:** nâng Next.js khỏi 16.3.3; đổi mật khẩu admin; HSTS; đăng ký lại webhook Telegram.
3. Khóa server action thêm/xóa/đổi tên cơ thủ theo trạng thái giải, không chỉ dựa vào giao diện.
4. **SAAS-1** (đã chốt 16/10): CLB tự xóa giải Đang ghi danh (có xác nhận) · Free tổng 5 giải trọn đời (giải ghi danh bị xóa không tính) · VIP 30 ngày + nhắc trước 3 ngày · anna tính 30 ngày từ ngày deploy SAAS-1.
5. **UI-2**: tab Top cơ thủ tràn ngang 295px + bảng "Bảng xếp hạng chung cuộc" minWidth 620px (PublicTournamentOverview) · trang CLB tràn 7px (R07) · màn 320px (R08).
6. **FIX-2** sửa kết quả trận: A06 A03 A09 A02 A08 A10.

## 7. Rủi ro đã biết
- 🔴 Mật khẩu super admin production vẫn admin123 (đang hoãn – #8).
- Next.js 16.3.3 có lỗ hổng critical/high theo `npm audit` ngày 16/10/2026 (A05).
- VIP chưa có hết hạn (A04); Free hiện code = 3 giải – cả hai sửa ở SAAS-1.
- Giải "Đang ghi danh" cũ, khi bấm "Sửa thông tin giải" (sau khi FEAT-2 lên), bắt buộc điền nội dung thi đấu.
- scripts/test-postgres.js không chạy được vì DB local lệch snapshot (A17).
- CSP còn unsafe-inline/unsafe-eval; rate limit đăng nhập in-memory (A11).
- Không chạy Claude Code và Cowork cùng sửa code một lúc. Deploy: Bước 5 đúng 1 lần, không chạy nền.

## 8. Cần anh quyết
- Mật khẩu admin vẫn admin123 (đang hoãn) – khi nào đổi?
- Có xóa bản cũ nhất `prev-20261015T175833Z` để giữ đúng 3 bản rollback không?

## 9. Tín hiệu hướng mới
- KiotViet_Khao-sat/: 93 ảnh khảo sát → module "Tính tiền giờ bàn / quản lý quán".
- "Claude outputs/": 6 skill quy trình cho dự án KUDO quản lý quán – chưa tồn tại.
