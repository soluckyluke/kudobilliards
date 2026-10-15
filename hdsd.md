# Huong Dan Nhan Ban Du An - KudoBilliards

Cap nhat: 2026-10-12

Day la ban tom tat tieng Viet de doi dev moi nam nhanh hien trang. Tai lieu chi tiet hon:

- `README.md`
- `docs/HANDOFF_2026-10-12.md` (moi nhat)
- `docs/HANDOFF_2026-08-27.md` (lich su)
- `docs/SECURITY_AUDIT_2026-08-27.md`

## 1. Du An La Gi

KudoBilliards la phan mem quan ly giai dau billiards cho CLB/BTC. He thong co:

- Trang chu gioi thieu phan mem.
- Dashboard tao va quan ly giai.
- Trang quan ly giai dau cho BTC.
- Trang view cong khai cho khach xem.
- TV board.
- Super admin.
- Free/VIP, VietQR va Telegram Bot duyet VIP.

## 2. Cong Nghe

```text
Next.js 16.3.3
React 19.2.4
TypeScript
PostgreSQL/pg runtime chinh
SQLite/better-sqlite3 giu cho backup va script migrate
JWT + httpOnly cookie
Telegram Bot API
```

## 3. Cach Chay

```bash
npm install
npm run dev
```

Mo:

```text
http://localhost:3000
```

Build:

```bash
npm run build
npm run start
```

Kiem tra bao mat dependency:

```bash
npm audit --omit=dev
```

## 4. Bien Moi Truong Can Co

Tao `.env.local` theo `.env.example`.

```env
AUTH_SECRET=<random 32+ chars>
DATABASE_URL=postgresql://kudo_app:<password>@127.0.0.1:5432/kudobilliards
TELEGRAM_BOT_TOKEN=<telegram token>
TELEGRAM_CHAT_ID=<admin chat id>
TELEGRAM_WEBHOOK_SECRET=<random 16+ chars>
BANK_ID=MB
ACCOUNT_NO=<so tai khoan>
ACCOUNT_NAME=<ten chu tai khoan>
REQUIRE_HTTPS=true
```

Production phai chay HTTPS.

## 5. Tinh Nang Quan Trong

- Tao giai dau, upload thumbnail, anh default.
- Them co thu thu cong va import paste danh sach.
- Hang co thu: `A, B, C, D, E, F, G, H, I, K`.
- Hat giong/seed cho admin.
- Wildcard du phong.
- The le:
  - 1 mang.
  - 2 mang.
  - 2 mang den Top 8 roi 1 mang.
  - 2 mang den Top 16 roi 1 mang.
- Bracket chia 2 chang: vong loai va knockout.
- View khach co tabs thong tin chung, so do, top co thu.
- Ket qua chung cuoc co podium va danh sach top.
- Trang chu hien 8 giai gan day.

## 6. Database / Deploy Hien Tai

- Online dang chay tai `http://103.237.144.234:3005/`.
- PM2 process: `kudo-beta`.
- Production da chuyen sang PostgreSQL tren VPS, database `kudobilliards`, user `kudo_app`, ket noi noi bo `127.0.0.1:5432`.
- Connection string nam trong `.env.local` tren VPS va `/root/kudo_pg.env`; khong commit secrets.
- SQLite `data/billiards.db` van duoc giu lai nhu backup/fallback, khong con la database runtime chinh.
- Script migrate: `scripts/migrate-sqlite-to-postgres.js`.
- Dot migrate gan nhat: users 4, tournaments 8, player_profiles 279, players 184, tables 76, wildcard_groups 4, matches 399, match_audits 6, vip_requests 0.

## 7. Bao Mat Hien Tai

Da hardening:

- Next.js len `16.3.3`.
- Security hardening da deploy len online; header/CSP va API nhay cam da verify sau deploy PostgreSQL.
- Route guard dung `src/proxy.ts`.
- Session doi chieu lai user DB moi request.
- Trang quan ly giai dau check ownership.
- Match/player update check `tournament_id`.
- Webhook Telegram can secret.
- VIP callback can request pending hop le.
- API test Telegram can super admin.
- Setup webhook khong chay bang GET.
- Upload thumbnail kiem tra magic bytes.
- Them security headers.

Can lam khi deploy:

- Doi/xoa super admin mac dinh trong DB.
- Dung HTTPS.
- Goi lai setup webhook bang POST sau deploy.

## 8. Giai Demo

Trang demo dang dung o nut "Xem demo truc tiep":

```text
/tournament/giai-billiards-svhn-2026-lan1-1787110831561/view
```

Giai demo nay mo phong 32 co thu hang G-H, the le 2 mang den Top 16, da tien toi tranh Top 8.

## 9. Backup

Backup truoc dot chuyen PostgreSQL:

```text
/Users/soluckyluke/Appsbox/Antigravityprojects/KudoBilliards_Backups/billiards_local_pre_pg_20261012_111120.db
/root/kudo-online-backups/billiards_pre_pg_20261012_111120.db
```

Backup cu truoc dot hardening:

Backup local truoc dot hardening:

```text
/Users/soluckyluke/Appsbox/Antigravityprojects/KudoBilliards_Backups/kudobilliards_pre_security_hardening_20260826_150216.tar.gz
```

Backup online truoc do:

```text
/root/kudo-online-backups/kudobilliards_online_full_20260822_104221.tar.gz
```

## 10. Luu Y Cho Dev

- Worktree hien co nhieu thay doi chua commit, bao gom dot PostgreSQL migration.
- Khong revert file tuy tien vi nhieu file la thanh qua cac dot UI/bracket/security.
- `src/middleware.ts` da duoc thay bang `src/proxy.ts`.
- Build production da pass sau PostgreSQL migration.
- `npm audit` van can xu ly rieng vi dependency/Next.js advisory.
- Can doc `docs/HANDOFF_2026-10-12.md` truoc khi tiep tuc phat trien.
