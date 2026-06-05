# Tài liệu phân tích dự án — Kudo Billiards Tournament Manager

> Cập nhật: 05/06/2026 | Phân tích bởi Claude Sonnet 4.6

---

## Mục lục

1. [Tổng quan dự án](#1-tổng-quan-dự-án)
2. [Tiến độ hiện tại](#2-tiến-độ-hiện-tại)
3. [Giao diện người dùng](#3-giao-diện-người-dùng)
4. [Cơ sở dữ liệu](#4-cơ-sở-dữ-liệu)
5. [Triển khai (Deployment)](#5-triển-khai-deployment)
6. [Bảo mật và chất lượng code](#6-bảo-mật-và-chất-lượng-code)
7. [Việc cần làm tiếp theo](#7-việc-cần-làm-tiếp-theo)

---

## 1. Tổng quan dự án

### Đây là ứng dụng gì?

**Kudo Billiards** là một **Web Application SaaS** — phần mềm quản lý giải đấu Billiards chuyên nghiệp phục vụ thị trường Việt Nam. Mục tiêu dài hạn là xây dựng hệ sinh thái SaaS toàn diện cho các câu lạc bộ Billiards (`kudobilliards.com`).

### Công nghệ sử dụng

| Thành phần | Công nghệ |
|---|---|
| Framework | **Next.js 16** (App Router + Turbopack) |
| Ngôn ngữ | **TypeScript** |
| Cơ sở dữ liệu | **SQLite** (`better-sqlite3`) — file tại `data/billiards.db` |
| Xác thực | JWT tự implement + cookie session |
| Icons | `lucide-react` |
| Thông báo | **Telegram Bot** webhook |
| Thanh toán | VietQR (chuyển khoản thủ công, admin duyệt) |
| Hosting | VPS DirectAdmin + PM2 tại `beta.thanhhieu.com.vn` |

### Cấu trúc thư mục

```
kudobilliards/
├── data/
│   └── billiards.db              # SQLite database (dữ liệu thật)
├── src/
│   ├── app/
│   │   ├── page.tsx              # Trang chủ (hiện chỉ redirect về /login)
│   │   ├── layout.tsx            # Layout gốc
│   │   ├── globals.css           # CSS toàn cục + design tokens
│   │   ├── actions.ts            # Server Actions: giải đấu, cơ thủ, bracket
│   │   ├── actions-match.ts      # Server Actions: điểm số, gán bàn, audit
│   │   ├── components/
│   │   │   ├── BracketView.tsx   # Component hiển thị nhánh đấu (WB + LB + GF)
│   │   │   ├── PlayerManager.tsx # Quản lý danh sách cơ thủ
│   │   │   ├── CreateTournamentForm.tsx
│   │   │   ├── WildCardModal.tsx
│   │   │   └── PublicTournamentOverview.tsx
│   │   ├── login/page.tsx        # Trang đăng nhập
│   │   ├── dashboard/
│   │   │   ├── page.tsx          # Dashboard chính (danh sách giải đấu)
│   │   │   ├── profile/          # Cài đặt thông tin quán (slug, tên, địa chỉ)
│   │   │   └── upgrade/          # Nâng cấp VIP (form + QR chuyển khoản)
│   │   ├── tournament/[id]/
│   │   │   ├── page.tsx          # Trang quản lý giải (có quyền admin)
│   │   │   └── view/page.tsx     # Trang xem công khai (không cần đăng nhập)
│   │   ├── tv/[id]/page.tsx      # TV Board — chiếu màn hình lớn (VIP only)
│   │   ├── c/[club_slug]/page.tsx# Trang public của từng quán
│   │   ├── admin/page.tsx        # Trang super admin (tạo/xóa user)
│   │   └── api/
│   │       ├── request-vip/      # API gửi yêu cầu VIP
│   │       ├── telegram-webhook/ # Nhận callback approve/reject VIP từ Telegram
│   │       └── setup-webhook/    # Thiết lập webhook Telegram
│   ├── lib/
│   │   ├── db.ts                 # Khởi tạo DB + schema + migrations
│   │   ├── auth.ts               # Hàm login/logout/getCurrentUser
│   │   ├── session.ts            # Tạo và verify JWT token
│   │   ├── byes.ts               # Thuật toán Dynamic Bye Resolver
│   │   ├── elo.ts                # Tính điểm Elo + badge hạng
│   │   └── telegram.ts           # Gửi tin nhắn Telegram bot
│   └── middleware.ts             # Bảo vệ route, redirect theo role
├── backup/
│   └── overview.txt              # Tài liệu tổng quan (rất đầy đủ)
├── deploy.sh                     # Script deploy thủ công lên VPS
├── .env.local                    # Biến môi trường (không commit)
└── CLAUDE.md / AGENTS.md         # Hướng dẫn cho AI assistant
```

---

## 2. Tiến độ hiện tại

### Tính năng đã hoàn thiện và hoạt động tốt

#### Hệ thống Bracket (Nhánh đấu)
- **Double Elimination** với đầy đủ thuật toán:
  - Serpentine Seeding (xếp hạt giống hình sin)
  - Criss-Cross Loser Drop (vắt chéo nhánh thua để tránh tái ngộ sớm)
  - Dynamic Bye Auto-Resolve (tự động xử lý lượt trống đệ quy)
  - Sudden Death Grand Final (chung kết 1 mạng, không có bracket reset)
- **Single Elimination** cũng được hỗ trợ đầy đủ
- Kéo-thả để hoán đổi vị trí cơ thủ trước khi giải bắt đầu
- Xáo trộn nhánh ngẫu nhiên (Shuffle) khi giải chưa đánh trận nào

#### Quản lý cơ thủ
- Thêm cơ thủ lẻ hoặc nhập hàng loạt (bulk import qua text)
- Gán hạt giống (seed) cứng cho từng cơ thủ
- Chỉnh tên trực tiếp trong modal điểm số hoặc danh sách cơ thủ
- Xóa cơ thủ khi giải chưa bắt đầu

#### Quản lý trận đấu
- Modal chuyên nghiệp: chọn bàn → bắt đầu → nhập điểm → xác nhận thắng
- Auto-pick bàn có sẵn (chọn bàn số nhỏ nhất)
- Audit log: lưu lịch sử mọi lần chỉnh sửa kết quả (bắt buộc nhập lý do)
- Cascade cleanup: khi đổi kết quả, tự dọn người thắng/thua cũ khỏi các vòng trong

#### Quản lý bàn chơi
- Gán bàn cho từng trận, khóa/mở trạng thái tự động
- Hiển thị badge "Bàn N" nổi trên match box khi đang sử dụng

#### Wild Card
- Thêm cơ thủ tham chiến muộn vào giải đang chạy
- Tự động link vào LB slot trống sớm nhất
- Nhóm theo đợt với label thời gian

#### TV Board (VIP only)
- Màn hình tối toàn màn hình, phông lớn, phù hợp chiếu lên tivi
- Auto-refresh mỗi 5 giây
- News ticker hiển thị trận đang live ở phía dưới

#### Hệ thống tài khoản và phân quyền
- Hai role: `super_admin` và `organizer`
- Middleware bảo vệ route theo role
- JWT session 7 ngày, httpOnly cookie

#### Trang Club Public (`/c/[slug]`)
- Hiển thị thông tin quán, địa chỉ
- Leaderboard top cơ thủ (theo Elo rating, có badge hạng)
- Danh sách giải đấu đã tổ chức

#### VIP System
- Organizer gửi yêu cầu nâng cấp → Telegram bot gửi thông báo cho admin
- Admin duyệt 1 click ngay trong Telegram
- Gói Free: tối đa 3 giải | Gói VIP: không giới hạn + TV Board

#### Elo Rating
- Tự động tính sau mỗi trận (K-factor = 32)
- 6 mức hạng: Tân Binh, Bạc, Vàng, Bạch Kim, Kim Cương, Rồng Xanh
- Hiển thị trên trang club public

---

### Tính năng đang làm dở hoặc chưa hoàn chỉnh

| Tính năng | File | Vấn đề |
|---|---|---|
| Landing page marketing | `src/app/page.tsx` | Chỉ có `redirect('/login')` — chưa implement 6 section theo spec |
| VietQR thanh toán | `.env.local` | `ACCOUNT_NO` và `ACCOUNT_NAME` bỏ trống — QR không sinh được |
| Trang admin VIP requests | Không có | Admin không có UI xem danh sách pending — chỉ duyệt qua Telegram |
| Đăng ký tài khoản | Không có | Chưa có self-service registration; chỉ admin tạo được account |
| Debug function | `actions.ts:201` | `cheatUpgradeToVip()` vẫn còn trong code production |
| File debug scripts | `/` root | `check_bracket.ts`, `fix_missing_losers.ts`, `investigate_ly_i.ts` chưa dọn |

---

### Bugs đang tồn tại

#### Bug 1 — NGHIÊM TRỌNG: JWT Secret bị sai

**File:** `src/lib/session.ts`, dòng 1

```ts
// HIỆN TẠI (sai):
const SECRET_KEY = process.env.SESSION_SECRET || 'super_secret_kudo_billiards_key_fallback_123456';

// Trong .env.local lại là:
AUTH_SECRET=kudo-billiards-super-secret-key-2024
```

**Vấn đề:** Biến env trong `session.ts` là `SESSION_SECRET` nhưng `.env.local` chỉ khai báo `AUTH_SECRET`. Do không tìm thấy `SESSION_SECRET`, app fallback về chuỗi hardcoded. Toàn bộ JWT đang được ký bằng key mặc định trong code, ai đọc source code đều có thể giả mạo session token.

**Cách sửa:** Đổi `process.env.SESSION_SECRET` thành `process.env.AUTH_SECRET` trong `session.ts`.

---

#### Bug 2 — NGHIÊM TRỌNG: Trang public Club bị chặn auth

**File:** `src/middleware.ts`, dòng 8-14

```ts
// Chỉ bypass những path này:
if (
    path === '/login' ||
    (path.startsWith('/tournament/') && path.endsWith('/view')) ||
    path.match(/\.(png|jpg|jpeg|gif|svg|ico)$/)
) { ... }
```

**Vấn đề:** Đường dẫn `/c/[club_slug]` (trang public của quán) **không** nằm trong danh sách bypass. Người dùng chưa đăng nhập truy cập trang quán sẽ bị redirect về trang login — không xem được dù đây là trang công khai.

**Cách sửa:** Thêm `path.startsWith('/c/')` vào điều kiện bypass.

---

#### Bug 3 — BẢO MẬT: Tài khoản mặc định hardcode

**File:** `src/lib/db.ts`, dòng 112-117

```ts
const defaultOrg = db.prepare('SELECT * FROM users WHERE email = ?').get('atbilliards');
if (!defaultOrg) {
    db.prepare('INSERT INTO users ...').run(
        'user_org_1', 'atbilliards', hashPassword('123456'), 'organizer'
    );
}
```

**Vấn đề:** Tài khoản `atbilliards/123456` được tạo tự động mỗi khi DB bị reset. Password yếu, hardcode trong source code, nguy cơ bị chiếm quyền truy cập.

**Cách sửa:** Xóa đoạn seed account này, hoặc chuyển credentials sang env variables.

---

#### Bug 4 — UX: Bàn không được giải phóng trong edge case

**File:** `src/app/actions-match.ts`, dòng 191-196

```ts
if (updated && (targetMatch.winner_id || targetMatch.score1 > 0 || targetMatch.score2 > 0)) {
    db.prepare('UPDATE matches SET ... status = ? WHERE id = ?').run('waiting', targetMatchId);
    if (targetMatch.table_id) {
        db.prepare('UPDATE tables SET status = ? WHERE id = ?').run('available', targetMatch.table_id);
    }
```

**Vấn đề:** Điều kiện `score1 > 0 || score2 > 0` không bắt được trường hợp match đang ở trạng thái `playing` (bàn đang chiếm) nhưng chưa nhập điểm. Nếu admin edit kết quả cascade xuống một trận đang `playing` với score 0-0, bàn sẽ không được giải phóng.

---

#### Bug 5 — Dead code

**File:** `src/app/components/BracketView.tsx`, dòng 1114-1117

```ts
// Khai báo nhưng không dùng, không export
function BracketViewWithModal(props: Parameters<typeof BracketView>[0]) {
  return <BracketView {...props} />;
}
```

---

## 3. Giao diện người dùng

### Landing Page (Trang chủ)

**Trạng thái: CHƯA CÓ**

File `src/app/page.tsx` hiện chỉ là:
```ts
export default function RootPage() {
    redirect('/login');
}
```

Mặc dù `backup/overview.txt` mô tả chi tiết 6 section:
1. **Hero** — tagline, 2 nút CTA, animated background với bóng billiards nổi
2. **Stats Bar** — 50+ CLB, 500+ giải, 10.000+ cơ thủ, 99.9% uptime
3. **Product Grid** — 6 module sản phẩm
4. **Why KudoBilliards** — 3 điểm khác biệt
5. **Pricing** — Free vs VIP Pro 299k/tháng
6. **CTA + Footer**

### UI Library và Design System

Không dùng UI library nào (không Tailwind, không Shadcn, không Chakra UI). Toàn bộ dùng:
- **Inline CSS** trực tiếp trong JSX
- **CSS Variables** trong `globals.css`
- **`clsx`** để combine class names

**Design tokens chính:**

```css
--bg-color: #0b1120;          /* Nền chính */
--glass-bg: #1e293b;          /* Panel glassmorphism */
--accent-color: #0ea5e9;      /* Cyan/Blue accent */
--success-color: #10b981;     /* Xanh lá (người thắng) */
--danger-color: #ef4444;      /* Đỏ (live, lỗi) */
--text-primary: #f8fafc;
--text-secondary: #94a3b8;
```

Bracket view dùng bộ màu riêng:
```css
#2e2e2e  /* Nền bracket */
#5a5a5a  /* Match box */
#4CAF50  /* Người thắng */
#363636  /* Header panel */
```

### Dark Mode

Hardcoded dark-only. Không có light mode, không có toggle.

### Responsive (Mobile)

| Trang | Mobile |
|---|---|
| Dashboard | Khá ổn — dùng `grid auto-fill`, `flexWrap` |
| Login | Tốt — fixed maxWidth 400px, centered |
| Admin | Ổn |
| Club Profile `/c/[slug]` | Ổn |
| **Bracket View** | **KHÔNG dùng được** — match cards cố định `width: 200px`, overflow ngang |
| **TV Board** | **Không responsive** — dùng `transform: scale(1.2)` cứng |

---

## 4. Cơ sở dữ liệu

### Thông tin chung

- **Loại:** SQLite (file `data/billiards.db`)
- **Mode:** WAL (Write-Ahead Logging) — tốt hơn cho concurrent reads
- **ORM:** Không dùng — raw SQL qua `db.prepare()`
- **Migration strategy:** ALTER TABLE trong try/catch (migration-safe pattern)

### Danh sách 9 bảng

#### 1. `tournaments` — Giải đấu

| Cột | Kiểu | Mô tả |
|---|---|---|
| id | TEXT PK | UUID |
| name | TEXT | Tên giải đấu |
| status | TEXT | `draft` / `active` / `completed` |
| table_count | INTEGER | Số bàn thi đấu |
| format | TEXT | `single_elimination` / `double_elimination` |
| owner_id | TEXT | FK → users.id |
| created_at | DATETIME | |

#### 2. `players` — Cơ thủ trong giải

| Cột | Kiểu | Mô tả |
|---|---|---|
| id | TEXT PK | UUID (BYE player: `BYE_{tournament_id}`) |
| tournament_id | TEXT FK | |
| name | TEXT | Tên hiển thị |
| seed | INTEGER | Hạt giống (null = chưa gán) |
| profile_id | TEXT FK | → player_profiles.id |
| created_at | DATETIME | |

#### 3. `tables` — Bàn thi đấu

| Cột | Kiểu | Mô tả |
|---|---|---|
| id | TEXT PK | UUID |
| tournament_id | TEXT FK | |
| name | TEXT | Tên bàn (Bàn 1, Bàn 2...) |
| status | TEXT | `available` / `playing` |

#### 4. `matches` — Trận đấu (bảng quan trọng nhất)

| Cột | Kiểu | Mô tả |
|---|---|---|
| id | TEXT PK | UUID |
| tournament_id | TEXT FK | |
| round | INTEGER | Số vòng |
| position | INTEGER | Vị trí trong vòng |
| player1_id | TEXT FK | |
| player2_id | TEXT FK | |
| score1 | INTEGER | Điểm player 1 |
| score2 | INTEGER | Điểm player 2 |
| winner_id | TEXT FK | Null khi chưa xong |
| next_match_id | TEXT FK | Trận vòng sau (người thắng đến) |
| loser_drop_match_id | TEXT FK | Trận LB (người thua rớt xuống) |
| bracket_type | TEXT | `winners` / `losers` / `grand_final` / `wildcard` |
| table_id | TEXT FK | Bàn đang đánh |
| status | TEXT | `waiting` / `playing` / `done` |
| started_at | DATETIME | |
| ended_at | DATETIME | |
| wildcard_group_id | TEXT FK | |

#### 5. `match_audits` — Lịch sử chỉnh sửa

| Cột | Kiểu | Mô tả |
|---|---|---|
| id | TEXT PK | |
| match_id | TEXT FK | |
| old_score1/2 | INTEGER | Điểm cũ |
| new_score1/2 | INTEGER | Điểm mới |
| old/new_winner_id | TEXT | |
| reason | TEXT | Lý do sửa (bắt buộc nhập) |
| created_at | DATETIME | |

#### 6. `users` — Tài khoản

| Cột | Kiểu | Mô tả |
|---|---|---|
| id | TEXT PK | |
| email | TEXT UNIQUE | Dùng làm username |
| password | TEXT | `salt:hash` (scrypt) |
| role | TEXT | `super_admin` / `organizer` |
| subscription_tier | TEXT | `free` / `vip` |
| subscription_expiry | DATETIME | |
| club_name | TEXT | Tên quán |
| club_slug | TEXT UNIQUE | Đường dẫn URL (`/c/ten-quan`) |
| club_address | TEXT | Địa chỉ |
| created_at | DATETIME | |

#### 7. `player_profiles` — Hồ sơ cơ thủ (Elo System)

| Cột | Kiểu | Mô tả |
|---|---|---|
| id | TEXT PK | |
| name | TEXT | Tên cơ thủ (lowercase indexed) |
| elo_rating | INTEGER | Mặc định 1000 |
| matches_played | INTEGER | Tổng số trận |
| wins | INTEGER | Số trận thắng |
| club_id | TEXT FK | → users.id (CLB sở hữu) |
| created_at | DATETIME | |

#### 8. `vip_requests` — Yêu cầu nâng cấp VIP

| Cột | Kiểu | Mô tả |
|---|---|---|
| id | TEXT PK | |
| user_id | TEXT FK | |
| club_name | TEXT | |
| email | TEXT | |
| amount | INTEGER | Mặc định 299.000 VNĐ |
| status | TEXT | `pending` / `approved` / `rejected` |
| telegram_message_id | INTEGER | Để edit tin nhắn sau |
| created_at | DATETIME | |
| resolved_at | DATETIME | |

#### 9. `wildcard_groups` — Nhóm Wild Card

| Cột | Kiểu | Mô tả |
|---|---|---|
| id | TEXT PK | |
| tournament_id | TEXT FK | |
| label | TEXT | VD: "Wild Card Đợt 14:30" |
| created_at | DATETIME | |

### Dữ liệu mẫu

Hai tài khoản được tạo tự động khi khởi động lần đầu:

| Email | Password | Role |
|---|---|---|
| `superadmin@billiards.com` | `admin123` | super_admin |
| `atbilliards` | `123456` | organizer |

**Lưu ý:** Hai account này nên được xóa hoặc đổi password trên môi trường production.

---

## 5. Triển khai (Deployment)

### Hạ tầng hiện tại

| Thứ | Chi tiết |
|---|---|
| Server | VPS DirectAdmin tại IP `103.237.144.234` |
| Domain đang dùng | `beta.thanhhieu.com.vn` |
| Domain mục tiêu | `kudobilliards.com` (chưa cấu hình) |
| Process manager | PM2, process name: `kudo-beta` |
| Deploy method | Thủ công qua `deploy.sh` |

### File `deploy.sh` làm gì?

```bash
# 1. Rsync code lên VPS (bỏ qua node_modules, .next, data, .env)
rsync -avz --exclude 'node_modules' --exclude '.next' ... /

# 2. SSH vào VPS chạy:
npm install
npm run build
pm2 restart kudo-beta
```

### Những gì còn thiếu

| Thứ | Trạng thái |
|---|---|
| `ecosystem.config.js` (PM2 config) | Không có — phải nhớ tên process `kudo-beta` |
| `Dockerfile` | Không có |
| `.env.example` | Không có — người mới deploy không biết cần biến gì |
| CI/CD pipeline | Không có (GitHub Actions, GitLab CI...) |
| HTTPS enforcement | Chỉ bật khi có `REQUIRE_HTTPS=true` trong env |
| Health check endpoint | Không có |
| Log management | Chỉ dùng PM2 default logs |

### Biến môi trường cần thiết

```env
# Auth
AUTH_SECRET=<chuỗi ngẫu nhiên dài 32+ ký tự>

# Telegram Bot (nhận yêu cầu VIP)
TELEGRAM_BOT_TOKEN=<lấy từ @BotFather>
TELEGRAM_CHAT_ID=<ID Telegram của admin>
TELEGRAM_WEBHOOK_SECRET=<tự đặt chuỗi bí mật>

# VietQR (thanh toán VIP)
BANK_ID=MB
ACCOUNT_NO=<số tài khoản ngân hàng>
ACCOUNT_NAME=<tên chủ tài khoản IN HOA>

# (Tùy chọn)
REQUIRE_HTTPS=true          # Bật cookie secure
NODE_ENV=production
```

---

## 6. Bảo mật và chất lượng code

### Bảo mật

| Hạng mục | Chi tiết | Đánh giá |
|---|---|---|
| Password hashing | `scrypt` (Node.js crypto), salt 16 bytes, 64 bytes output, format `salt:hash` | Tốt |
| JWT | Tự implement HMAC-SHA256 | Hoạt động nhưng có bug secret key (xem Bug 1) |
| Session | httpOnly cookie, 7 ngày | Ổn |
| Cookie Secure | Chỉ bật khi `REQUIRE_HTTPS=true` | Cần thiết lập trên production |
| Rate limiting | Không có trên bất kỳ endpoint nào | Thiếu — login có thể bị brute-force |
| CSRF | Next.js Server Actions có built-in CSRF origin check | Ổn |
| Input validation | Chỉ basic trim + empty check | Nên thêm Zod schema validation |
| SQL Injection | Dùng prepared statements toàn bộ | Tốt |
| Authorization | `requireOwnership()` kiểm tra owner trước mọi mutation | Tốt |

### Chất lượng code

| Hạng mục | Đánh giá |
|---|---|
| Test coverage | **0%** — không có file test nào |
| TypeScript | Sử dụng nhưng nhiều chỗ dùng `as any` |
| Error handling | Cơ bản — Server Actions trả `{ error: string }` |
| Code organization | Tốt — tách rõ actions.ts / actions-match.ts |
| Dead code | Còn `BracketViewWithModal` không dùng, các file debug script ở root |
| Comments | Đủ ở những chỗ cần thiết |

### Vấn đề bảo mật cần sửa ngay

1. **JWT Secret** (`session.ts:1`): Đổi `SESSION_SECRET` → `AUTH_SECRET` để khớp với `.env.local`
2. **Default accounts** (`db.ts:112`): Xóa hoặc chuyển sang env-driven
3. **`cheatUpgradeToVip()`** (`actions.ts:201`): Xóa function debug này
4. **Public route middleware** (`middleware.ts:8`): Thêm `/c/` vào bypass list

---

## 7. Việc cần làm tiếp theo

### Ưu tiên P0 — Sửa ngay trước khi có user thật

#### 1. Fix JWT Secret (30 phút)

**File:** `src/lib/session.ts`, dòng 1

```ts
// Sửa từ:
const SECRET_KEY = process.env.SESSION_SECRET || 'super_secret...';

// Thành:
const SECRET_KEY = process.env.AUTH_SECRET;
if (!SECRET_KEY) throw new Error('AUTH_SECRET env var is required');
```

#### 2. Fix Middleware — Mở public routes (15 phút)

**File:** `src/middleware.ts`, dòng 8

```ts
if (
    path === '/login' ||
    path === '/' ||                                        // Trang chủ
    path.startsWith('/c/') ||                             // Trang public club
    (path.startsWith('/tournament/') && path.endsWith('/view')) ||
    path.match(/\.(png|jpg|jpeg|gif|svg|ico)$/)
) {
    return NextResponse.next();
}
```

#### 3. Xóa default account `atbilliards` (15 phút)

**File:** `src/lib/db.ts`, xóa dòng 112-117:
```ts
// XÓA ĐOẠN NÀY:
const defaultOrg = db.prepare('SELECT * FROM users WHERE email = ?').get('atbilliards');
if (!defaultOrg) { ... }
```

#### 4. Xóa `cheatUpgradeToVip()` (5 phút)

**File:** `src/app/actions.ts`, xóa hàm tại dòng 201-207.

---

### Ưu tiên P1 — Cần thiết cho production

#### 5. Tạo file `.env.example`

Tạo file `.env.example` ở root (không có thông tin nhạy cảm thật):

```env
AUTH_SECRET=your-super-secret-key-here-minimum-32-chars
TELEGRAM_BOT_TOKEN=your_bot_token_from_botfather
TELEGRAM_CHAT_ID=your_telegram_chat_id
TELEGRAM_WEBHOOK_SECRET=your_webhook_secret
BANK_ID=MB
ACCOUNT_NO=your_bank_account_number
ACCOUNT_NAME=YOUR NAME IN UPPERCASE
REQUIRE_HTTPS=true
```

#### 6. Tạo `ecosystem.config.js` cho PM2

```js
module.exports = {
  apps: [{
    name: 'kudo-billiards',
    script: 'node_modules/.bin/next',
    args: 'start',
    env: {
      NODE_ENV: 'production',
      PORT: 3000
    }
  }]
};
```

#### 7. Xây dựng Landing Page marketing

Implement `src/app/page.tsx` theo spec trong `backup/overview.txt`:
- Hero section với animated background
- Stats bar
- Product grid (6 module)
- Why KudoBilliards
- Pricing (Free vs VIP 299k)
- CTA + Footer

#### 8. Trang Admin xem VIP Requests

Thêm vào `/admin` một panel liệt kê `vip_requests` với status `pending`, cho phép admin duyệt/từ chối trực tiếp trên web (không chỉ qua Telegram).

---

### Ưu tiên P2 — Nâng cao trải nghiệm

#### 9. Self-service Registration

Hiện tại chỉ super_admin mới tạo được account. Cần flow đăng ký tự phục vụ tại `/register`:
- Nhập tên quán, email, password
- Tạo account với role `organizer`, tier `free`
- Redirect về dashboard

#### 10. Mobile Responsive cho Bracket View

Bracket view hiện dùng fixed widths không responsive. Giải pháp:
- Thêm `overflowX: 'auto'` wrapper với horizontal scroll
- Trên mobile: thêm hint "Vuốt ngang để xem đầy đủ"
- Hoặc: tạo list view dạng accordion cho mobile

#### 11. Rate Limiting cho Login

Thêm giới hạn số lần thử đăng nhập sai. Cách đơn giản nhất:
- Dùng in-memory Map lưu số lần fail theo IP
- Sau 5 lần fail: chờ 15 phút

#### 12. Thêm Rate Limiting và Schema Validation

- Dùng `zod` để validate input tại các Server Actions quan trọng
- Đặc biệt là các form tạo giải, thêm cơ thủ, đăng ký

---

## Tóm tắt nhanh

| Hạng mục | Điểm |
|---|---|
| Core features (bracket, match) | 9/10 — Rất hoàn chỉnh |
| Landing page marketing | 0/10 — Chưa làm |
| Mobile responsiveness | 3/10 — Dashboard ổn, Bracket không dùng được |
| Bảo mật | 5/10 — Có lỗi JWT secret, thiếu rate limit |
| Tests | 0/10 — Không có |
| DevOps | 4/10 — Deploy thủ công, thiếu PM2 config và .env.example |
| Tài liệu | 7/10 — `backup/overview.txt` rất đầy đủ |

---

*Tài liệu này được tạo tự động từ phân tích source code. Cập nhật lại khi có thay đổi lớn.*
