# 02 · LỘ TRÌNH SẢN PHẨM SaaS – KudoBilliards / BiCup

> BẢN GỐC · Cập nhật 2026-10-16 (kết thúc phiên). ✅ xong · 🟡 một phần · ⬜ chưa làm. Chỉ đổi trạng thái khi có bằng chứng kiểm chứng.

## 1. Định vị
- Khách trả tiền: chủ CLB / BTC giải billiards tại Việt Nam. Người dùng phụ: khán giả, cơ thủ.
- Giá trị lõi: tạo giải → xếp nhánh tự động → chạy trận → công bố kết quả, không kẻ tay.
- Gói: Free (hiện code 3 giải; **đã chốt 16/10: 5 giải trọn đời**, giải Đang ghi danh bị xóa không tính – làm ở SAAS-1; không TV board) · VIP 299.000đ/tháng (**đã chốt: hết hạn 30 ngày, nhắc trước 3 ngày** – SAAS-1). Thu tiền: VietQR → Telegram → duyệt tay.

## 2. Thứ tự ưu tiên
An toàn dữ liệu > Ổn định > Doanh thu (chuyển đổi VIP) > Tính năng mới.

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
| P0-6 | Backup tự động hằng ngày + bản sao ngoài VPS | ⬜ | Bản ≤ 24h ở 2 nơi |

### P1 – Ổn định codebase
| Mã | Việc | TT | Tiêu chí đạt |
|---|---|---|---|
| P1-1 | Commit toàn bộ code (+ .gitignore) | ✅ 15/10 | 4 commit 754c3aa→6b50b9e, tag prod-2026-10-15, git status sạch (chưa push) |
| P1-2 | Tách bộ xử lý nhánh khỏi actions.ts | ⬜ | Module riêng, actions chỉ gọi vào |
| P1-3 | Unit test bracket 16/24/32/48, BYE, Wild Card, hybrid | 🟡 | Đang có test tích hợp scripts/test-postgres.js |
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
| SAAS-1 | CLB xóa giải Đang ghi danh · Free 5 giải trọn đời · VIP 30 ngày + nhắc 3 ngày | ⬜ | Theo 04_NGHIEP-VU mục 7 |
| UI-2 | Trang khán giả điện thoại: R05 + bảng xếp hạng chung cuộc, R07, R08 (đếm LIVE đã sửa ở HOTFIX-GHIDANH) | ⬜ | Tab Top không tràn, cột HẠNG 100% trong màn hình |
| FIX-2 | Sửa kết quả an toàn: A06 A03 A09 A02 A08 A10 | ⬜ | Kịch bản S1–S17 đạt, Elo đúng |
| FIX-3 | Doanh thu: A04 VIP hết hạn, A07 + A24 giới hạn Free | ⬜ | VIP quá hạn tự về Free; 6 request đồng thời ≤ 3 giải |
| UI-3 | TV 4K (R13), tên podium TV (R14) | ⬜ | Chữ đọc được ở 3840×2160 |

### P2 – Tài khoản người dùng thật
P2-1 Đổi mật khẩu ⬜ · P2-2 Quên mật khẩu ⬜ · P2-3 Rate limit lưu DB ⬜ · P2-4 Audit log admin ⬜ · P2-5 Siết CSP ⬜

### P3 – Mở rộng SaaS
P3-1 PostgreSQL ✅ · P3-2 Trang CLB /c/[slug] ✅ · P3-3 Thanh toán tự đối soát ⬜ · P3-4 Hạn VIP + gia hạn + nhắc ⬜ (→ SAAS-1) · P3-5 Trang thống kê chỉ số SaaS cho admin ⬜ · P3-6 Tỉ số tức thì ⬜ · P3-7 Xếp hạng cơ thủ xuyên giải 🟡 (Elo cơ bản)

## 5. Hệ sinh thái 6 module
Tổ chức giải ✅ · Xếp hạng cơ thủ 🟡 · Tính tiền giờ bàn ⬜ (đã khảo sát KiotViet) · CRM hội viên ⬜ · Camera highlight ⬜ · Chấm công ⬜
