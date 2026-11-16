# 04 · BẢNG THUẬT NGỮ NGHIỆP VỤ – KudoBilliards / BiCup

> BẢN GỐC · Tạo 2026-10-16 · Rút từ code thật (commit 56d9de2), mỗi mục có `file:dòng` làm bằng chứng.
> **ĐỌC FILE NÀY TRƯỚC MỌI VIỆC.** Mục có "CẦN ANH AN XÁC NHẬN" là chưa chắc nghĩa – không được tự suy diễn. Mục "✅ Đã chốt 16/10" là quyết định của anh An (mục 7).
> Bài học gốc: FIX-1 (15/10) hiểu nhầm `draft` = "giải nháp ẩn" → giấu mất giải "Đang ghi danh" khỏi trang chủ.

## 1. Trạng thái giải (`tournaments.status`)

Ghi chú bàn giao 20/10/2026: online là nguồn chuẩn, local chỉ test. Các số dòng cũ bên dưới là tham chiếu lịch sử; tra lại tên hàm trước khi sửa.

| Giá trị trong DB | Tên hiển thị | Nghĩa nghiệp vụ | Bằng chứng |
|---|---|---|---|
| `draft` | **Đang ghi danh** | Giải **ĐÃ CÔNG KHAI**, đang nhận cơ thủ, chưa xếp nhánh. Khán giả xem được. **KHÔNG phải giải nháp ẩn.** | tạo giải luôn ghi `'draft'`: src/app/actions.ts:318 · nhãn: src/lib/tournament-status.ts:3-6 |
| `active` | **Đang diễn ra** | Đã bấm "Tạo sơ đồ nhánh" → có nhánh đấu, đang thi đấu | src/app/actions.ts:894, 909, 914, 1022 |
| `completed` | **Đã kết thúc** | Chung kết có người thắng (tự động), hoặc chủ giải bấm "Kết thúc giải" | tự động: src/app/actions-match.ts:161 · nút tay: src/app/tournament/[id]/page.tsx:51-52, src/app/actions.ts:1601 |

- Chuyển trạng thái chỉ đi một chiều: draft → active → completed. Khi đã `active` thì không còn thêm/xóa cơ thủ từ giao diện (trang quản lý chỉ hiện form cơ thủ khi `draft`: src/app/tournament/[id]/page.tsx:76-77).
- Hạt giống ban đầu chỉ sửa khi `draft`. **Chặng 2 có bộ hạt giống độc lập** trong Danh sách cơ thủ → Hạt giống chặng 2, trước khi chặng này có dữ liệu thi đấu; không ghi đè seed ban đầu. Tối đa 8 hạt giống cho Top 16, 4 cho Top 8; số liên tục từ 1, không trùng cơ thủ/số. Lưu hạt giống không tự đổi vị trí; nút Xáo trộn mới áp dụng vị trí bảo vệ hạt giống (src/app/actions-knockout.ts, src/lib/knockout-draw.ts).
- **Đổi thể lệ giải ban đầu:** source online hiện cho đổi khi `draft`, hoặc đã có sơ đồ `active` nhưng chưa có trận `playing` và chưa có người thắng ở trận không phải BYE. Nếu đổi thể lệ/suất Wild Card trong trường hợp sau, xóa sơ đồ cũ và tạo lại; kết quả BYE tự động không coi là đã thi đấu. Đây khác với sắp lại riêng chặng 2 sau vòng loại. Các trường nội dung/số cơ thủ vẫn có khóa riêng khi đã có sơ đồ (updateTournamentInfo trong src/app/actions.ts).
- **Nơi hiển thị trạng thái** (đều dùng 3 nhãn tiếng Việt ở trên):
  - Trang chủ: nhãn trên ảnh thẻ giải (src/app/page.tsx – hàm dùng chung)
  - Trang khán giả: nút góc phải + mục "Trạng thái" (src/app/components/PublicTournamentOverview.tsx:182-186)
  - Dashboard, trang quản lý giải, trang CLB: badge (src/lib/tournament-status.ts)
  - Trang CLB có 3 ô đếm: Đang ghi danh / Đang diễn ra / Đã kết thúc (src/app/c/[club_slug]/page.tsx)
- ✅ **Đã chốt 16/10:** "Đang diễn ra" bắt đầu khi BTC bấm "Tạo sơ đồ nhánh" (không theo giờ starts_at) – giữ nguyên.

## 2. Vai trò

| Vai | Cách có | Xem được | Sửa được | Bằng chứng |
|---|---|---|---|---|
| **Khách** (không đăng nhập) | – | Trang chủ, /login, /register, /c/<slug>, /tournament/<id>/view (mọi trạng thái) | Không gì | src/proxy.ts:9-15 (danh sách trang không cần đăng nhập) |
| **CLB** (`role = 'organizer'`) | Tự đăng ký (/register) hoặc super admin tạo | Như khách + dashboard, hồ sơ CLB, trang quản lý **giải của mình**, TV giải của mình (nếu VIP) | Giải của mình: thêm/xóa cơ thủ (khi Đang ghi danh), tạo/xáo nhánh, chấm điểm, sửa kết quả, Wild Card, sửa lịch & địa điểm, kết thúc giải. Hồ sơ CLB + cơ sở của mình | đăng ký = organizer: src/app/actions.ts:69 · kiểm tra chủ giải: src/app/actions.ts:235-245 (requireOwnership) |
| **Super admin** (`role = 'super_admin'`) | Có sẵn trong DB | Mọi giải, trang /admin, TV mọi giải (không cần VIP) | Mọi việc CLB làm được trên **mọi** giải + **xóa giải** + tạo/xóa tài khoản CLB + duyệt/từ chối VIP | bỏ qua kiểm tra chủ: src/app/actions.ts:239 · /admin chỉ super admin: src/proxy.ts:33-37 · xóa giải chỉ super admin: src/app/actions.ts:564-566 · tạo user chỉ role organizer: src/app/admin/actions.ts:26 |

- Hiện tại CLB **không tự xóa được giải của mình** (src/app/actions.ts:566).
- ✅ **Đã chốt 16/10:** CLB được xóa giải **"Đang ghi danh"** của mình (có hộp xác nhận); giải đã bắt đầu/kết thúc chỉ super admin xóa. **[Chưa làm – đợt SAAS-1]**
- Phiên đăng nhập: cookie `kudo_auth`, 7 ngày (src/lib/auth.ts:97-102).

## 3. Gói Free / VIP

| Mục | Free | VIP | Bằng chứng |
|---|---|---|---|
| Số giải | Tối đa **3 giải** (đếm **mọi** giải của CLB, kể cả đã kết thúc) | Không giới hạn | src/app/actions.ts:288-291 |
| TV board (/tv/<id>) | Không | Có (chỉ giải của mình) | src/app/tv/[id]/page.tsx:21 |
| Giá | – | 299.000đ (server tự quyết, không tin client) | src/app/api/request-vip/route.ts:7 |
| Hết hạn | – | **Hiện KHÔNG có hết hạn** (lỗi A04) | admin duyệt có ghi +30 ngày: src/app/admin/actions.ts:83 · Telegram duyệt không ghi hạn: src/app/api/telegram-webhook/route.ts:127 · không chỗ nào đọc `subscription_expiry` |

- **Cách duyệt VIP:** CLB bấm gửi yêu cầu ở /dashboard/upgrade → server tạo `vip_requests` (pending) + gửi tin Telegram có nút Duyệt/Từ chối → admin bấm trên Telegram (src/app/api/telegram-webhook/route.ts) **hoặc** trong /admin (src/app/admin/actions.ts:77-95). Mỗi CLB chỉ có 1 yêu cầu pending cùng lúc.
- ✅ **Đã chốt 16/10 – Free:** tổng **5 giải trọn đời**; giải "Đang ghi danh" bị xóa **không tính lượt**. (Code hiện: 3 giải, đếm mọi giải; chữ trang hồ sơ "3 giải hoạt động cùng lúc" – sẽ sửa cả hai.) **[Chưa làm – SAAS-1]**
- ✅ **Đã chốt 16/10 – VIP:** 299.000đ/**tháng**, hết hạn sau **30 ngày**, nhắc gia hạn **trước 3 ngày**. CLB anna (đang VIP) tính 30 ngày **từ ngày deploy SAAS-1**. **[Chưa làm – SAAS-1]**

## 4. Dữ liệu công khai vs riêng tư

| Loại | Công khai (khách thấy) | Riêng tư (chỉ chủ giải / super admin) | Bằng chứng |
|---|---|---|---|
| Cơ thủ | Tên, hạng (A–K), hạt giống, kết quả trận | **SĐT**, profile_id | cột công khai: src/lib/public-tournament.ts:16-18 · SĐT chỉ ở getPlayers có kiểm tra chủ: src/app/actions.ts:258-260 |
| Giải | Tên, thể lệ, trạng thái, ảnh, số bàn, lịch (starts_at/ends_at), tên + địa chỉ cơ sở | **owner_id** (mã chủ giải) | src/lib/public-tournament.ts:6-13 |
| CLB | Tên CLB, slug, địa chỉ cơ sở chính + cơ sở khác, bảng xếp hạng Elo (top 50 hồ sơ cơ thủ) | **Email**, mật khẩu, gói cước, id | trang CLB: src/app/c/[club_slug]/page.tsx (chỉ SELECT id, club_name, club_address) · Elo: src/app/c/[club_slug]/page.tsx:107 |
| Lịch sử sửa điểm | – | Chỉ chủ giải / super admin | src/app/actions.ts:265-272 |

- Quy tắc kiểm tra tự động: mọi trang công khai phải có **0 SĐT, 0 email, 0 owner_id** (scripts/business-check.js).
- ✅ **Đã chốt 16/10:** bảng xếp hạng Elo top 50 trên trang CLB **giữ công khai**.

## 5. Thể lệ, BYE, Wild Card, cơ sở

| Tên nội bộ (`format`) | Tên hiển thị | Cách đánh | Bằng chứng |
|---|---|---|---|
| `single_elimination` | Loại trực tiếp (1 mạng) | Thua 1 trận là bị loại | src/app/page.tsx:12-16 |
| `double_elimination` | Loại trực tiếp kép – 2 mạng | Thua 2 trận mới bị loại (nhánh thắng + nhánh thua), chung kết 1 trận quyết định (không đánh lại) | src/app/actions.ts:868 (cần ≥ 3 người) · src/app/actions-match.ts:158-162 |
| `double_to_single_top4` | **2 mạng đến Top 8** (tên cũ trong code có "top4" nhưng thực tế là Top 8) | Vòng loại 2 mạng đến khi còn 8 người → Top 8 đánh loại trực tiếp | src/app/actions.ts:726-728 (top4 → 8) |
| `double_to_single_top16` | 2 mạng đến Top 16 | Như trên nhưng còn 16 người | src/app/actions.ts:726-728 |

- **BYE:** khi số cơ thủ không phải lũy thừa của 2, ô trống điền "BYE" (mã `BYE_<id giải>`), người gặp BYE tự đi tiếp (src/app/actions.ts:883, src/lib/byes.ts). BYE không phải người thật, không tính Elo.
- **Wild Card** (cơ thủ vào muộn, chỉ 1 mạng):
  - Thể lệ 2 mạng thuần: WC đánh với nhau, người thắng vào nhánh thua ở vòng sớm nhất còn chỗ (src/app/actions.ts – addWildCardPlayers, nhánh `double_elimination`).
  - Thể lệ Top 8/16: chủ giải chọn khi tạo giải 0/1/2 suất (src/app/actions.ts:307); mỗi suất = 2 cơ thủ; người thắng đánh "Play-in" tranh vé Top 8/16; đóng khi Top 8/16 đã tạo (src/app/actions.ts:1372).
  - Mỗi đợt 2–8 người (src/app/actions.ts:1363-1366).
- **Cơ sở CLB** (FEAT-1): `users.club_address` = **cơ sở chính**; bảng `club_venues` = các cơ sở khác. Giải có `venue_id` NULL = tổ chức tại cơ sở chính. Địa chỉ hiển thị luôn lấy giá trị hiện tại (JOIN), không chép vào bảng giải (src/lib/public-tournament.ts:8-9). Không xóa được cơ sở đang có giải (src/app/actions.ts:431-443).
- **Lịch giải:** `starts_at`/`ends_at` bắt buộc khi tạo giải mới, ô nhập hiểu là **giờ Việt Nam** (src/lib/datetime.ts – parseVnLocalInput). Giải cũ chưa có lịch hiện "Chưa cập nhật lịch".
- **Nội dung thi đấu:** BTC chọn khi tạo/sửa giải đang ghi danh: 9 Bi, 10 Bi, 8 Ball, Carom 3 Băng, Carom Libre hoặc Snooker. Trang khán giả ghép thành một thông tin dễ đọc, ví dụ **“9 Bi · Hạng H–I · 2 mạng đến Top 8”** (từ 30/10: khoảng hạng ghi “Hạng A–K” bằng gạch nối dài, trùng hạng ghi “Hạng H”; A là hạng cao nhất, K thấp nhất); luật phá và số ván chạm hiển thị ở dòng phụ. Giải cũ thiếu một trường vẫn hiển thị các phần dữ liệu còn có, không làm mất thông tin thể lệ.
- Ghi chú: form tạo giải không còn nút `double_elimination` thuần (src/app/components/CreateTournamentForm.tsx:263-268); chữ "Loại trực tiếp kép" đang dùng ở form (Top 8) và trang khán giả (2 mạng thuần).
- ✅ **Đã chốt 16/10:** tên và thể lệ **giữ như hiện tại**.

## 6. Trang → hiển thị gì → cho ai

### Bổ Sung Chặng 2 (Online 19/10)
- Hai thể thức hybrid Top 8/16: khi đủ người vào knockout, mặc định giữ sơ đồ. Nút Xáo trộn áp dụng ngay, không có popup chọn chế độ; kéo thả trực tiếp đổi đúng hai cơ thủ ở vòng đầu, cùng trận hoặc khác trận.
- Xáo trộn bảo vệ bộ hạt giống riêng. Kéo thả thủ công có thể cố ý ghép hai hạt giống; hiển thị cảnh báo không chặn, không mở popup xác nhận.
- Chỉ chủ giải/super admin; server khóa transaction và đối chiếu trạng thái. Chỉ cập nhật player1_id/player2_id của round=1, phase=knockout; giữ kết quả, ID/liên kết chặng 1.
- Khóa nếu chặng 2 có trận không còn waiting, được gán bàn, có thời gian bắt đầu/kết thúc, điểm/kết quả hoặc có cơ thủ vào vòng sau. Giải kết thúc cũng không được sắp lại.
- knockout_draw_audits lưu người thao tác, seed, vị trí trước/sau cho quản trị; không cung cấp audit hay bộ seed riêng này ra trang khán giả.
- Bằng chứng: src/app/actions-knockout.ts, src/lib/knockout-draw.ts, BracketView.tsx, KnockoutSeedFields.tsx; kiểm thử trong docs/STAGE2_DRAW_2026-10-19.md.

| Trang | Ai vào được | Hiển thị | Bằng chứng |
|---|---|---|---|
| `/` trang chủ | Mọi người | Giới thiệu + **8 giải mới nhất của mọi CLB, MỌI trạng thái** (kể cả Đang ghi danh): tên, nhãn trạng thái, thể lệ, số cơ thủ, lịch, địa chỉ | src/app/actions.ts:217-236 (KHÔNG lọc status) |
| `/login`, `/register` | Mọi người | Form đăng nhập / đăng ký CLB (đăng ký = gói Free) | src/proxy.ts:10-11 |
| `/c/<slug>` | Mọi người | Thông tin CLB, địa chỉ, 3 ô đếm trạng thái, bảng Elo top 50, danh sách giải của CLB | src/app/c/[club_slug]/page.tsx |
| `/tournament/<id>/view` (khán giả) | Mọi người | 3 tab: Thông tin chung (lịch, địa điểm + Chỉ đường, số cơ thủ, thể lệ, Wild Card, trạng thái, danh sách cơ thủ có Hạng) · Sơ đồ giải đấu · Top cơ thủ (podium + xếp hạng) | src/app/components/PublicTournamentOverview.tsx:217-219 |
| `/dashboard` | CLB, super admin | Form tạo giải (có lịch + nơi tổ chức) + danh sách giải của mình (super admin: mọi giải) | src/app/actions.ts:205-215 |
| `/dashboard/profile` | CLB | Gói cước, tên CLB, slug, địa chỉ cơ sở chính, các cơ sở khác | src/app/dashboard/profile/page.tsx |
| `/dashboard/upgrade` | CLB | Thông tin chuyển khoản + gửi yêu cầu VIP | src/app/dashboard/upgrade/page.tsx |
| `/tournament/<id>` (quản lý) | Chủ giải, super admin | Đang ghi danh: thêm cơ thủ, hạt giống, tạo nhánh. Đang diễn ra/Đã kết thúc: sơ đồ, nhập điểm, sửa kết quả (có lịch sử), Wild Card, danh sách cơ thủ (có SĐT), nút sửa lịch & địa điểm | src/app/tournament/[id]/page.tsx:12-14 (canManageTournament) |
| `/tv/<id>` | Chủ giải (gói VIP), super admin | Màn hình lớn: sơ đồ tự làm mới 5 giây, tin chạy chữ, podium khi xong | src/app/tv/[id]/page.tsx:15-23 |
| `/admin` | Chỉ super admin | Tạo tài khoản CLB, danh sách tài khoản (có email), yêu cầu VIP + duyệt/từ chối | src/proxy.ts:33-37, src/app/admin/page.tsx:29 |

## 7. Quyết định của anh An – Đã chốt 16/10
0. 2 giải demo bị xóa sáng 16/10 là **do anh An xóa** – không phải sự cố, không khôi phục.
1. "Đang diễn ra" bắt đầu khi BTC bấm Tạo sơ đồ nhánh – giữ nguyên.
2. CLB chỉ được xóa giải "Đang ghi danh" của mình (có xác nhận); giải đã bắt đầu/kết thúc chỉ super admin xóa. **[Chưa làm – SAAS-1]**
3. Free: tổng 5 giải trọn đời; giải Đang ghi danh bị xóa không tính lượt. **[Chưa làm – SAAS-1]**
4. VIP 299.000đ/tháng, hết hạn sau 30 ngày, nhắc gia hạn trước 3 ngày; anna tính 30 ngày từ ngày deploy SAAS-1. **[Chưa làm – SAAS-1]**
5. Bảng Elo top 50 giữ công khai.
6. Tên và thể lệ giữ như hiện tại.

## 8. Nguồn Chuẩn Và Môi Trường Test – Chốt 20/10
- Online là bản chuẩn cả code/data; local chỉ là bản nháp test, không có quyền tự ghi đè production.
- Đồng bộ một chiều online → local, backup local trước khi thay. Không copy secrets hoặc kết nối database production sang cấu hình chạy local.
- Local là snapshot có thời điểm; sau đồng bộ hai môi trường có thể khác do vận hành độc lập. Không hứa khớp realtime.
- Phát triển/deploy phải kiểm tra lại online và được duyệt; không đẩy database test lên VPS, không khôi phục thử nghiệm cũ chỉ vì còn trong backup.

Hiện không còn mục "CẦN ANH AN XÁC NHẬN" nào.
