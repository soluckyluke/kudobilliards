# RESPONSIVE 15/10/2026 – BiCup trên mọi thiết bị

> Chỉ rà soát, không sửa code. Ảnh chụp lưu ở `output/responsive-2026-10-15/img/` (git bỏ qua thư mục này). Số đo thô ở `output/responsive-2026-10-15/results-prod.jsonl` và `results-local.jsonl`.
> Công cụ: Playwright 1.60, chạy Chromium 1223 và WebKit 26.4 (Safari). WebKit cài vào bộ nhớ đệm Playwright, nằm ngoài dự án.

## 1. Phạm vi đã kiểm tra

- **746 lượt đo**, mỗi lượt có 1 ảnh chụp. Không có lượt nào lỗi tải trang.
  - **Production** (https://bicup.kudo.net.vn, chỉ xem, không đăng nhập): 17 trang/trạng thái × 20 kích thước = 340 lượt. Gồm `/`, `/login`, `/register`, trang 404, `/c/annabilliards`, và trang khán giả × 3 tab của 4 giải:
    - `svhn` (32 người, Top 16, đã có podium)
    - `7e64065e` (32 người, nhánh thắng-thua, đã kết thúc; cùng nhiều người nhất với `svhn`)
    - `c6ea70d5` (17 người, số lẻ)
    - `demo-registration` (nháp)
    - Production **không có giải nào đang diễn ra**, nên trạng thái này được kiểm tra bằng giải thử ở local.
  - **Local** (DB cổng 5436, đăng nhập bằng cookie thử): 20 trang/trạng thái × 20 kích thước + 2 trang TV × 3 kích thước = 406 lượt.
    - Trang: dashboard, cài đặt quán, nâng cấp VIP, admin, trang quản lý giải (nháp 64 người / đang đánh 64 người / loại trực tiếp 12 / Top 8 có Wild Card 20 / Top 16 đã xong 33), trang khán giả của giải đang đánh × 3 tab, trang CLB.
    - Cửa sổ bật lên: bắt đầu trận, nhập điểm, sửa kết quả (có lịch sử sửa), danh sách cơ thủ, Wild Card, nhập nhanh danh sách.
    - Dữ liệu thử: 6 giải, đủ 4 thể lệ, tên cơ thủ dài 33–40 ký tự có dấu. **Đã xóa sau khi xong**, DB local trở lại 9 giải như trước.
- **Kích thước:**
  - Điện thoại: 320×568, 360×800, 375×667, 390×844, 430×932 (WebKit + Chromium, chế độ di động, cảm ứng); xoay ngang 844×390 (WebKit)
  - iPad (WebKit): 768×1024, 820×1180, 1024×768, 1024×1366
  - Laptop (Chromium): 1280×800, 1366×768, 1440×900
  - PC (Chromium): 1920×1080, 2560×1440
  - TV (Chromium): 1280×720, 1920×1080, 3840×2160
- **Không áp dụng / không đo được:**
  - App **không có menu riêng cho điện thoại**: thanh trên chỉ có logo, nên không có gì để kiểm tra.
  - Lỗi `100vh` khi thanh địa chỉ Safari co giãn: chế độ giả lập không tái hiện được, cần thử trên iPhone thật.
  - Thao tác chạm thật: chỉ giả lập.

## 2. Kết quả đo tự động (tổng)

| Mục đo | Kết quả |
|---|---|
| 1. Trang bị kéo ngang | 14 trang/trạng thái bị trên điện thoại. 3 trang bị trên iPad dọc (admin, quản lý giải nháp và cửa sổ nhập nhanh của nó). Laptop / PC / TV: 0 |
| 2. Chữ bị cắt không có "…" | 0 |
| 3. Phần tử đè nhau | 0 lỗi thật. 4 chỗ máy báo, nhưng xem ảnh thì chỉ là chữ in đậm xuống dòng (báo nhầm) |
| 4. Điện thoại | Vùng bấm < 44px: có ở mọi trang. Chữ < 12px: 0–171 phần tử/trang. Ô nhập < 16px: login 2, register 4, admin 3, trang nháp 64 |
| 5. Cửa sổ bật lên | 24 lượt có nút bị khuất, không cuộn tới được |
| 6. Ảnh lỗi/méo, thanh cố định che | 0 ảnh méo, 0 ảnh lỗi thật (1 báo nhầm do ảnh `live-broadcast.gif` chưa tải xong lúc đo), 0 thanh cố định che nội dung |
| 7. Lỗi JavaScript / console / hydration | **0 trên 746 lượt** |
| 8. Sơ đồ nhánh | Cuộn ngang trong khung, cả trang không bị kéo ngang ở 100% kích thước |

## 3. Ma trận tổng quan

✅ = không lỗi hoặc chỉ lỗi ⚪ · ⚠️ = có lỗi 🟡 · ❌ = có lỗi 🔴/🟠

| Trang | Điện thoại | iPad | Laptop | PC | TV |
|---|---|---|---|---|---|
| Trang chủ `/` | ⚠️ R10 | ✅ | ✅ | ✅ | – |
| `/login`, `/register`, 404 | ⚠️ R09 R10 | ✅ | ✅ | ✅ | – |
| Trang CLB `/c/<slug>` | ⚠️ R07 | ✅ | ✅ | ✅ | – |
| Khán giả – Thông tin chung | ⚠️ R08 R09 | ✅ | ✅ | ✅ | – |
| Khán giả – Sơ đồ | ✅ | ✅ | ✅ | ✅ | – |
| Khán giả – Top cơ thủ | ❌ R05 | ✅ | ✅ | ✅ | – |
| Dashboard | ❌ R06 | ✅ | ✅ | ✅ | – |
| Cài đặt quán | ✅ | ✅ | ✅ | ✅ | – |
| Nâng cấp VIP | ⚠️ R08 | ✅ | ✅ | ✅ | – |
| Admin | ❌ R01 R06 | ❌ R01 | ✅ | ✅ | – |
| Quản lý giải – nháp (+ nhập nhanh) | ❌ R01 R02 R09 | ❌ R01 | ✅ | ✅ | – |
| Quản lý giải – đang đánh (+ nhập điểm/sửa) | ❌ R02 R04 R10 R11 | ❌ R04 | ❌ R04 | ❌ R04 | – |
| Quản lý giải – Wild Card | ❌ R02 (xoay ngang) | ✅ | ✅ | ✅ | – |
| Quản lý giải – đã kết thúc (+ sửa) | ❌ R02 | ✅ | ✅ | ✅ | – |
| TV `/tv/<id>` | – | – | – | – | ⚠️ R13 (4K) |

## 4. Bảng lỗi

Ảnh chụp nằm trong `output/responsive-2026-10-15/img/`. Chữ viết tắt: `c` = Chromium, `w` = WebKit/Safari.

| Mã | Mức | Trang | Thiết bị (kích thước, trình duyệt) | Lỗi là gì | Ảnh chụp | Nguyên nhân (file:dòng) | Cách sửa đề xuất | Công sức |
|---|---|---|---|---|---|---|---|---|
| R01 | 🔴 | Quản lý giải **nháp** (thêm cơ thủ), Admin | Mọi điện thoại (c+w): trang rộng 906–908px, thừa 533–588px. iPad dọc 768/820: thừa 87–139px | Bố cục 2 cột không xuống 1 cột. Trình duyệt phải thu nhỏ cả trang. Trên điện thoại, nút "Thêm nhanh" **bị tiêu đề chặn**, bấm thường không ăn (Playwright báo `h1 … intercepts pointer events`). Cửa sổ "Thêm nhanh" rộng 500px bị cắt, **3/3 nút khuất** (ô dán, Hủy, Xác nhận) | `local_manage-draft64_base_chromium_375x667.jpg`, `local_manage-draft64_popup-bulk_chromium_375x667.jpg`, `local_admin_base_chromium_375x667.jpg` | `src/app/components/PlayerManager.tsx:78`, `src/app/admin/page.tsx:65`: `gridTemplateColumns: 'minmax(300px, 1fr) 2fr'` | Dùng `repeat(auto-fit, minmax(min(300px,100%), 1fr))`, hoặc thêm media query: dưới 900px thì 1 cột | S |
| R02 | 🔴 | Cửa sổ nhập điểm / sửa kết quả / Wild Card / nhập nhanh | Sửa kết quả: 320, 360, 375 (c+w), xoay ngang 844×390. Nhập điểm: 320×568 (c+w). Wild Card + nhập nhanh: xoay ngang 844×390. Tổng 24 lượt | Cửa sổ cao hơn màn hình (sửa kết quả cao 873–1012px trên màn 568–667px) mà không cuộn được. Nút **"Đóng"** bị đẩy khuất lên trên. Ở 320px còn khuất cả ô lý do sửa → **không lưu được bản sửa**. Xoay ngang: nút "Hủy"/"Tạo nhánh Wild Card" khuất phía dưới | `local_manage-active64_popup-edit_chromium_375x667.jpg`, `local_manage-active64_popup-score_chromium_320x568.jpg`, `local_manage-top8wc_popup-wildcard_webkit_844x390.jpg` | `src/app/components/BracketView.tsx:1021-1029` (thanh trượt dưới, không có `maxHeight`/`overflowY`). `src/app/components/WildCardModal.tsx:48-70` (`overflow: hidden`, không giới hạn chiều cao). `src/app/components/PlayerManager.tsx:205-216` | Thêm `maxHeight: '90dvh'` + `overflowY: 'auto'`. Ghim nút Đóng/Lưu ở mép cửa sổ | S |
| R04 | 🟠 | Quản lý giải đang đánh: cửa sổ nhập điểm + lịch sử sửa | **Mọi thiết bị**, cả Chromium và WebKit | Giờ bắt đầu trận và giờ trong "Lịch sử chỉnh sửa" hiện **"Invalid Date"** | `local_manage-active64_popup-score_chromium_320x568.jpg`, `local_manage-active64_popup-edit_chromium_375x667.jpg` | `src/app/components/BracketView.tsx:1040-1045, 1259-1261`. PostgreSQL trả dạng `2026-10-15 23:16:01.213+07`; code đổi thành `…T23:16:01.213+07`, trình duyệt không đọc được múi giờ `+07` (thiếu `:00`). Em đã chạy thử bằng `new Date(...)`: ra Invalid Date. Production cũng dùng PostgreSQL nên bị y hệt | Chuẩn hóa múi giờ thành `+07:00`, hoặc server trả sẵn chuỗi ISO (`toISOString`) | S |
| R05 | 🟠 | Trang khán giả – tab **Top cơ thủ** | Mọi điện thoại (c+w). Giải đã kết thúc: thừa 241–350px. Giải chưa có kết quả: thừa 92px | Bảng xếp hạng ép trang rộng 654–670px. **Bảng vinh danh bị đẩy lệch phải, tên nhà vô địch bị cắt**. Em đã thử ẩn bảng xếp hạng: trang về đúng 375px, nên bảng vinh danh không phải thủ phạm | `prod_view-giai-bil_tab-Top-cơ-thủ_chromium_375x667.jpg` | `src/app/components/PublicTournamentOverview.tsx:710, 731`: `gridTemplateColumns: '100px minmax(0, 1fr) 84px 130px'`, khung cha là `display: grid` với 1 cột tự giãn | Trên điện thoại chuyển hàng thành 2 dòng (ẩn hoặc thu cột 84/130px). Khung cha dùng `minmax(0, 1fr)` | M |
| R06 | 🟠 | Dashboard, Admin – thanh đầu trang | Dashboard: 10/11 cỡ điện thoại, thừa 116–172px. Admin: mọi điện thoại | Hàng tiêu đề + "Xin chào email" + nút không xuống dòng. Tiêu đề vỡ 3 dòng, **nút "Cài Đặt Quán" bị cắt ở mép phải**, nút "Đăng xuất" nằm ngoài màn hình | `local_dashboard_base_chromium_375x667.jpg` | `src/app/dashboard/page.tsx:39, 46`, `src/app/admin/page.tsx:~44, 53` (flex không có `flexWrap`) | Thêm `flexWrap: 'wrap'`; trên điện thoại xếp dọc, email xuống dòng (`word-break`) | S |
| R07 | 🟡 | Trang CLB `/c/<slug>` (production + local) | 320, 360, 375 (c+w): thừa 62px | Thẻ giải có bề ngang tối thiểu 350px, rộng hơn màn hình | `prod_club_base_chromium_375x667.jpg` | `src/app/c/[club_slug]/page.tsx:146`: `minmax(350px, 1fr)` | `minmax(min(300px,100%), 1fr)` | S |
| R08 | 🟡 | Màn 320px: dashboard (thẻ giải), nâng cấp VIP, khán giả – Thông tin chung | 320×568 (c+w): thừa 11–22px | Lưới tối thiểu 300px cộng lề trang vượt quá 320px | `local_upgrade_base_*_320x568.jpg`, `prod_view-giai-bil_base_webkit_320x568.jpg` | `src/app/dashboard/page.tsx:131`, `src/app/dashboard/upgrade/upgrade.module.css:27`, `src/app/components/PublicTournamentOverview.tsx:~512` (hàng "Thời gian diễn ra / Tổng số cơ thủ") | Giống R07: dùng `min(…,100%)` | S |
| R09 | 🟡 | Login, register, 404, admin, trang nháp (ô hạt giống), ô tìm cơ thủ (trang khán giả) | Điện thoại (c+w) | Chữ trong ô nhập < 16px (14px / 13.3px / 12.8px) → **iPhone tự phóng to khi chạm vào ô**, phải thu nhỏ lại bằng tay | Số đo `inputEx` | `src/app/globals.css:226` (`.input-field` không khai báo `font-size`). Ô hạt giống/tìm kiếm đặt `0.8rem` trong JSX | Trên điện thoại đặt `font-size: 16px` cho input/select/textarea | S |
| R10 | 🟡 | Quản lý giải, danh sách cơ thủ, login, trang chủ | Điện thoại | Vùng bấm nhỏ: "Danh sách cơ thủ"/"Thêm Wild Card" cao 26px. Nút sửa tên trong danh sách cơ thủ: 65 nút < 24px. Ô và nút đăng nhập cao 37–38px. Link chân trang cao 20px | Số đo `tapEx` | `src/app/components/BracketView.tsx:918-935, 1311-1337`; `.input-field`/`.btn` trong `globals.css` | `min-height: 44px` cho nút trên điện thoại; tăng padding biểu tượng sửa | S–M |
| R11 | 🟡 | Quản lý giải (mọi trạng thái) | Điện thoại | Tiêu đề 2.5rem: tên giải dài chiếm cả màn hình đầu (7 dòng ở 375px), phải cuộn mới thấy nút | `local_manage-active64_base_chromium_375x667.jpg` | `src/app/globals.css:159-160` (`.title { font-size: 2.5rem }`) | Dùng `font-size: clamp(1.5rem, 6vw, 2.5rem)` | S |
| R13 | 🟡 | TV `/tv/<id>` | 3840×2160 (4K) | Giao diện không phóng to theo màn hình: sơ đồ chỉ chiếm khoảng 40% bề ngang, chữ khoảng 11px, đứng xa khó đọc. 1280/1920 hiển thị ổn | `local_tv-active64_base_chromium_3840x2160.jpg` so với `…_1920x1080.jpg` | `src/app/tv/[id]/page.tsx` (cỡ chữ/khung px cố định). BracketView dùng px cố định | Thêm `zoom`/`scale` theo bề ngang màn (ví dụ `clamp`, hoặc tỉ lệ = innerWidth/1920) | M |
| R12 | ⚪ | Sơ đồ nhánh, thẻ trạng thái | Điện thoại | Chữ < 12px: tên cơ thủ trong sơ đồ 11px, nhãn hạng 10.9px (124–171 phần tử/trang). Cố ý để vừa ô trận | Số đo `fontEx` | `src/app/components/BracketView.tsx` (renderPlayerRow) | Giữ nguyên; có thể tăng lên 12px nếu tăng bề ngang ô trận | M |
| R14 | ⚪ | TV – màn hình vinh danh | 1920×1080 | Tên dài bị cắt "Vũ Xuân …", "Huỳnh Minh…" (hạng 3 xuống 2 dòng rồi mới cắt) | `local_tv-done33_base_chromium_1920x1080.jpg` | `src/app/components/PodiumBanner.tsx` (`.kudo-podium.is-tv .kudo-podium-name`) | Ở chế độ TV cho phép 2 dòng / giảm cỡ chữ theo độ dài tên | S |

Không có mã R03: lỗi này trùng nguyên nhân với R02 nên đã gộp vào R02.

**Tổng: 13 lỗi.** 🔴 2 · 🟠 3 · 🟡 6 · ⚪ 2.

## 5. Phát hiện ngoài phạm vi giao diện (ghi lại để xử lý sau)

- Trang CLB production `/c/annabilliards` ghi **"2 GIẢI ĐANG LIVE"**, trong khi production không có giải nào đang diễn ra. Code đếm cả giải nháp là "live" (`src/app/c/[club_slug]/page.tsx:52`: `status !== 'completed'`). Ảnh: `prod_club_base_chromium_375x667.jpg`.
- Trang chủ 2560px: nội dung nhỏ, dồn giữa màn, nhưng không vỡ bố cục (không tính là lỗi).

## 6. Đề xuất gom đợt sửa

1. **Đợt UI-1, chặn dùng trên điện thoại (S, khoảng nửa ngày):** R01 + R02 + R06 + R04. Sửa CSS lưới / flex-wrap / max-height, và hàm đọc ngày giờ. Sau khi sửa chạy lại script đo này: mục tràn ngang trên điện thoại và nút khuất phải về 0.
2. **Đợt UI-2, trang khán giả (M):** R05 + R07 + R08. Đây là trang công khai, khán giả thường xem bằng điện thoại.
3. **Đợt UI-3, dễ dùng trên iPhone (S–M):** R09 + R10 + R11.
4. **Đợt UI-4, TV (M):** R13 + R14, cần thử trên TV thật của CLB.
