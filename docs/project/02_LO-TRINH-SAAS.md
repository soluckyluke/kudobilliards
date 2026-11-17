# 02 · LỘ TRÌNH SẢN PHẨM SaaS – KudoBilliards / BiCup

> Cập nhật 17/11/2026 (PLAYER-FORM ✅, P0-6a ✅; rà soát lộ trình + Superpowers 16/11, xem mục 7); các việc khác giữ trạng thái đóng phiên 30/10. ✅ xong · 🟡 một phần · ⬜ chưa làm. Chỉ đổi trạng thái khi có bằng chứng kiểm chứng. Số liệu lịch sử không phải trạng thái online hiện tại.

## 1. Định vị
- Khách trả tiền: chủ CLB / BTC giải billiards tại Việt Nam. Người dùng phụ: khán giả, cơ thủ.
- Giá trị lõi: tạo giải → xếp nhánh tự động → chạy trận → công bố kết quả, không kẻ tay.
- Gói: Free (hiện code 3 giải; **đã chốt 16/10: 5 giải trọn đời**, giải Đang ghi danh bị xóa không tính – làm ở SAAS-1; không TV board) · VIP 299.000đ/tháng (**đã chốt: hết hạn 30 ngày, nhắc trước 3 ngày** – SAAS-1). Thu tiền: VietQR → Telegram → duyệt tay.

## 2. Thứ tự ưu tiên
An toàn dữ liệu > Ổn định > Doanh thu (chuyển đổi VIP) > Tính năng mới.

- **Quy tắc đã chốt 20/10:** online là nguồn chuẩn về code/data; local chỉ test. Snapshot online → local đã hoàn tất, không phải đồng bộ realtime. Không tự đẩy database local lên production.
- 30/10: quota đã chạm trần (ghi file bị chặn) – đã dọn, còn ~1 GB; kiểm tra quota trước mỗi lần deploy. Cảnh báo an toàn audit vẫn cần tái kiểm tra. SAAS-1 vẫn là backlog đã duyệt về hướng sản phẩm, không tự coi là đã triển khai.

## 3. Chỉ số SaaS
| Chỉ số | Cách đo | 15/10 | Mục tiêu |
|---|---|---|---|
| Tài khoản CLB | users role organizer | 4 users tổng | chờ anh chốt |
| Giải tạo mới / tuần | tournaments.created_at | 8 → 10 (13–15/10) | chờ anh chốt |
| Trận được chấm | matches có winner | 399 → 454 | chờ anh chốt |
| Tỉ lệ Free → VIP | vip_requests duyệt / users | 0 | chờ anh chốt |
| Doanh thu tháng | số VIP × 299.000đ | 0 | chờ anh chốt |
| CLB quay lại (≥ 2 giải) | group by owner_id | chưa đo | chờ anh chốt |

## 4. Lộ trình kỹ thuật
### P0 – An toàn production
| Mã | Việc | TT | Tiêu chí đạt |
|---|---|---|---|
| P0-1 | Đổi mật khẩu super admin mặc định | ⏸️ hoãn 15/10 (anh An quyết) | admin123 không còn đăng nhập được – công cụ sẵn: /home/kudo/tools/set-admin-password.js |
| P0-2 | Đăng ký lại Telegram webhook (domain HTTPS mới) | ⬜ | Gửi VIP thử → admin nhận tin + duyệt được |
| P0-3 | Header HSTS | ⬜ | Có Strict-Transport-Security |
| P0-4 | HTTPS + domain riêng | ✅ 15/10 | bicup.kudo.net.vn 200 |
| P0-5 | Backup production tự chứa | ✅ 15/10 | checksum pass |
| P0-6 | Backup tự động hằng ngày + bản sao ngoài VPS | 🟡 (16/11: mới có backup tay P0-6a) | Bản ≤ 24h ở 2 nơi |

### P1 – Ổn định codebase
| Mã | Việc | TT | Tiêu chí đạt |
|---|---|---|---|
| P1-1 | Commit mốc code hiện hành (+ .gitignore) | 🟡 30/10 | Đã commit local 94e5466 (baseline = online, kiểm chứng sha256) + 601a3f6; chưa push GitHub, docs chưa commit |
| P1-2 | Tách bộ xử lý nhánh khỏi actions.ts | ⬜ | Module riêng, actions chỉ gọi vào |
| P1-3 | Unit test bracket 16/24/32/48, BYE, Wild Card, hybrid | 🟡 | Đang có test tích hợp scripts/test-postgres.js. 16/11: cần thêm nền test nhanh cho logic thuần (đề xuất `node --test`, không thêm thư viện – [Giả định] chưa thử) để làm TDD trước SAAS-1 |
| P1-4 | Dọn lint + file debug gốc | ⬜ | npm run lint pass |
| P1-5 | Quy trình deploy chuẩn | ✅ 15/10 | Skill kudo-deploy chạy 3 lần (FIX-1, UI-1, UI-HOTFIX); thêm chốt chặn Bước 5 sau sự cố chạy lặp |

### P1b – Sửa lỗi theo AUDIT / RESPONSIVE (15/10)
| Mã | Việc | TT | Bằng chứng / tiêu chí |
|---|---|---|---|
| FIX-1 | Ẩn SĐT trang công khai/TV, khóa audit + TV, ẩn giải nháp (A01 A21 A22 A26) | ✅ 15/10 | Production 10/10 giải SĐT=0 (trước 36+21) |
| UI-1 | Giao diện điện thoại BTC/trọng tài (R01 R02 R04 R06 R09 R10 R11) | ✅ 15/10 | Tràn 588px→0, nút khuất 20→0, ô nhập <16px 1.562→0 |
| UI-HOTFIX | Cột Hạng danh sách cơ thủ trên điện thoại | ✅ 15/10 | 0%→100% dòng trong màn hình (72/72) |
| FEAT-1 | Lịch + địa điểm giải, nhiều cơ sở CLB | ✅ 16/10 | Online 924fd48; 18/18 quy tắc, múi giờ đúng |
| HOTFIX-GHIDANH | Hiện lại giải Đang ghi danh trên trang chủ, nhãn/đếm trạng thái | ✅ 16/10 | Online 56d9de2; trang chủ có 515c58c3 "Đang ghi danh" |
| QUY-TRINH | Bảng nghiệp vụ 04 + business-check + bảng "người dùng thấy gì khác" | ✅ 16/10 | business-check bắt được lỗi giấu giải (5 FAIL trên bản cũ) |
| FEAT-2 | Thứ trong lịch, đơn vị tổ chức, số cơ thủ tối đa, nội dung thi đấu | ✅ 16/10 (online) | Deploy 20261016T091622Z; migration +6 cột; dữ liệu không giảm; business-check không hồi quy |
| UI-COMPACT | Giao diện điện thoại gọn (< 640px) | ✅ 16/10 (online) | Playwright online 390×844: bố cục đạt, console 0 lỗi/0 cảnh báo |
| FEAT-PASS | Quản lý mật khẩu: CLB tự đổi MK + Super Admin reset MK | ✅ 17/10 (online) | Deploy 20261017T080532Z; ChangePasswordForm + ResetPasswordButton; business-check 93/93 PASS |
| UI-ALIGN | Cân bằng chiều cao 2 cột chi tiết giải, căn lề thẳng hàng, màu text #94a3b8 | ✅ 17/10 (online) | Deploy 20261017T080532Z; CSS Grid 170px 1fr; stretch align 2 cột; 93/93 PASS |
| TOURNAMENT-EDITOR | Sửa thông tin giải, đổi thể lệ trước trận đầu và tái tạo nhánh khi cần | ✅ theo source online đồng bộ 20/10 | updateTournamentInfo phân biệt chưa thi đấu / đã có trận; không hiểu nhầm việc đã tạo sơ đồ là luôn khóa thể lệ. Chưa chạy lại mọi tình huống trong bước đóng phiên |
| STAGE2-DRAW | Xáo trộn / kéo thả trực tiếp chặng 2 Top 8/16, hạt giống riêng, audit và khóa sau start | ✅ 19/10 (online) | Build EH32L94vXrPbpLgwVsPnk; 3 kịch bản Top/Wild Card, 300 preview mỗi lượt test, desktop/mobile; business-check VPS 93/93. Touch thật chưa kiểm thử |
| FORM-UX | Form tạo/sửa giải báo lỗi đúng ô, giữ dữ liệu khi lỗi; "Hạng A–K"; danh sách cơ thủ khán giả <1024px hiện toàn bộ | ✅ 30/10 (online) | Deploy 20261030T093451Z (commit 601a3f6); business-check VPS 102/102; gián đoạn ≈1,4 giây; local Playwright T1–T5 + 4 độ rộng đạt. Form tạo giải chưa test trên production (cần tài khoản CLB) |
| PLAYER-FORM | Form "Thêm cơ thủ" giữ dữ liệu khi server báo lỗi | ✅ 17/11 | Online 12:40 ngày 17/11 (deploy 20261117T050638Z, commit `a597486`); business-check 120/120 trước và sau [Đã đo]. Còn: anh An bấm thử trên production |
| SYNC-ONLINE-LOCAL | Online làm chuẩn; sao lưu rồi đồng bộ code + database về local | ✅ 20/10 | 103 file khớp byte, đủ 11 bảng/cột/dữ liệu khớp snapshot 00:11:34; build PASS, business-check local 93/93; không sửa VPS |
| SAAS-1 | CLB xóa giải Đang ghi danh · Free 5 giải trọn đời · VIP 30 ngày + nhắc 3 ngày | ⬜ | Theo 04_NGHIEP-VU mục 7 |
| UI-2 | Trang khán giả điện thoại: R05 + bảng xếp hạng chung cuộc, R07, R08 (đếm LIVE đã sửa ở HOTFIX-GHIDANH) | ⬜ | Tab Top không tràn, cột HẠNG 100% trong màn hình |
| FIX-2 | Sửa kết quả an toàn: A06 A03 A09 A02 A08 A10 | 🟡 | Đã deploy MATCH-SAFETY 17/10 (kiểm tra điểm, người thắng, nhánh phụ thuộc, Elo/bàn); chưa xác nhận đầy đủ S1–S17 để đóng toàn bộ audit |
| FIX-3 | Doanh thu: A04 VIP hết hạn, A07 + A24 giới hạn Free | ⬜ | VIP quá hạn tự về Free; giới hạn Free đúng mức đã chốt 5 giải trọn đời kể cả khi có request đồng thời (SAAS-1) |
| UI-3 | TV 4K (R13), tên podium TV (R14) | ⬜ | Chữ đọc được ở 3840×2160 |

### P2 – Tài khoản người dùng thật
P2-1 Đổi mật khẩu ✅ 17/10 (online: CLB tự đổi + Super Admin reset) · P2-2 Quên mật khẩu ⬜ · P2-3 Rate limit lưu DB ⬜ · P2-4 Audit log admin ⬜ · P2-5 Siết CSP ⬜

### P3 – Mở rộng SaaS
P3-1 PostgreSQL ✅ · P3-2 Trang CLB /c/[slug] ✅ · P3-3 Thanh toán tự đối soát ⬜ · P3-4 Hạn VIP + gia hạn + nhắc ⬜ (→ SAAS-1) · P3-5 Trang thống kê chỉ số SaaS cho admin ⬜ · P3-6 Tỉ số tức thì ⬜ · P3-7 Xếp hạng cơ thủ xuyên giải 🟡 (Elo cơ bản)

## 5. Hệ sinh thái 6 module
Tổ chức giải ✅ · Xếp hạng cơ thủ 🟡 · Tính tiền giờ bàn ⬜ (đã khảo sát KiotViet) · CRM hội viên ⬜ · Camera highlight ⬜ · Chấm công ⬜

## 6. Điểm Dừng 20/10
- Phiên này đã hoàn tất sắp cặp chặng 2, đồng bộ và tài liệu bàn giao; không mở hạng mục tính năng mới khi đóng phiên.
- Sửa giữ dữ liệu form khi lỗi và điều chỉnh số bàn chỉ có trên bản nháp local cũ, đã đưa vào backup trước sync. Không đánh dấu là tính năng hiện hành của online; chỉ khôi phục/nghiên cứu nếu được yêu cầu.
- Test chặng 2 trước sync vẫn là bằng chứng lịch sử; script chỉ có trong archive local trước đồng bộ. Chưa đưa lại vào scripts/ của source chuẩn.

## 7. Rà Soát 16/11 – Thứ Tự Làm Tiếp Và Cách Làm
[Đã đo 16/11, 15:34–16:xx] Online chạy bản 30/10, code khớp local; 11 giải · 688 trận (+2 giải, +170 trận so với 30/10); backup mới nhất 30/10 (17 ngày); VPS khởi động lại 10:41 ngày 15/11, app tự bật lại; quota 4.066 MB / mềm 11.120 MB (đã được nới, trước là 5.120 MB); giải Lần 45 (8adb3eb5) đang đánh, 7 trận.

Thứ tự (theo "An toàn dữ liệu > Ổn định > Doanh thu > Tính năng mới"); cỡ việc và chuỗi skill theo CLAUDE.md mục 0b:

| # | Mã | Việc | Cỡ | Cách làm | Điều kiện / tiêu chí đạt |
|---|---|---|---|---|---|
| 1 | P0-6a | Backup production ngay (170 trận mới chưa có backup) | Nhỏ | vps-safety-rules + script backup sẵn có | ✅ 16/11: `20261116T085712Z`, 67 MB, checksum 3/3 OK [Đã đo] |
| 2 | PLAYER-FORM | Form Thêm cơ thủ giữ dữ liệu khi lỗi | Nhỏ | systematic-debugging → sửa → verification (Playwright local) | ✅ 17/11: đã deploy lúc 0 trận đang đánh, 0 giải Đang ghi danh [Đã đo] |
| 3 | P0-6b + QUOTA | Backup tự động hằng ngày, bản sao ngoài VPS, tự dọn bản cũ | Vừa | brainstorming (chọn nơi lưu bản sao) → vps-safety-rules | Luôn có bản ≤ 24h ở 2 nơi; quota không vượt 80% mức mềm |
| 4 | P1-3 | Nền test nhanh cho logic thuần | Vừa | test-driven-development | Chạy được 1 lệnh, < 10 giây, không cần database |
| 5 | SAAS-1 + FIX-3 | CLB xóa giải Đang ghi danh · Free 5 giải · VIP 30 ngày + nhắc | Lớn | brainstorming → writing-plans → executing-plans → requesting-code-review + security-review | Theo 04 mục 7; cần P0-2 (Telegram webhook) trước khi bật nhắc gia hạn |
| 6 | UI-2 | Trang khán giả điện thoại | Vừa | ui-ux-pro-max → verification (Playwright 375/768px) | Tab Top không tràn, cột HẠNG 100% trong màn hình |

Việc chờ anh An quyết, không tự làm: OLD-DRAFT-EDIT (giữ hay nới), P0-1 (mật khẩu super admin, đang hoãn), commit/push docs, FORM-UX-PROD (anh tự thử trên production).
Việc cần tìm hiểu thêm khi có dịp chạm VPS: nguyên nhân VPS khởi động lại 15/11 [chưa rõ]; lỗi "Server Reference ID" trong log PM2 từ 25/10.
Spec Kit (github/spec-kit): đã tìm hiểu, CHƯA cài; chỉ cân nhắc lại khi làm module mới hoàn toàn (vd tính tiền giờ bàn).
