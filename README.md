# KudoBilliards

Phan mem quan ly giai dau billiards cho CLB va ban to chuc giai dau. Du an dang chay bang Next.js App Router, PostgreSQL tren VPS va co cac man hinh chinh cho trang chu, dashboard quan ly, trang xem cong khai, TV board, quan tri super admin va he thong VIP qua Telegram.

Tai lieu ban giao chi tiet nam trong:

- [docs/HANDOFF_2026-10-12.md](docs/HANDOFF_2026-10-12.md): handoff moi nhat sau khi deploy lai va chuyen database sang PostgreSQL.
- [docs/HANDOFF_2026-08-27.md](docs/HANDOFF_2026-08-27.md): handoff cu truoc dot PostgreSQL, giu de tham chieu lich su.
- [docs/SECURITY_AUDIT_2026-08-27.md](docs/SECURITY_AUDIT_2026-08-27.md): cac loi bao mat da phat hien, da fix, va checklist van hanh an toan.
- [hdsd.md](hdsd.md): ban tom tat tieng Viet de doc nhanh.

## Tech Stack

- Next.js `16.3.3` App Router + Turbopack
- React `19.2.4`
- TypeScript
- PostgreSQL qua `pg` cho runtime chinh
- SQLite `data/billiards.db` van duoc giu de backup/fallback va script migrate
- JWT tu implement + httpOnly cookie
- Telegram Bot webhook cho quy trinh duyet VIP
- VietQR cho thanh toan chuyen khoan thu cong

## Chay Local

```bash
npm install
npm run dev
```

Mo:

```text
http://localhost:3000
```

Build production:

```bash
npm run build
npm run start
```

Kiem tra dependency security:

```bash
npm audit --omit=dev
```

## Bien Moi Truong

Tao `.env.local` tu `.env.example`.

Bat buoc:

```env
AUTH_SECRET=<chuoi bi mat dai 32+ ky tu>
DATABASE_URL=postgresql://kudo_app:<password>@127.0.0.1:5432/kudobilliards
TELEGRAM_BOT_TOKEN=<telegram bot token>
TELEGRAM_CHAT_ID=<admin chat id>
TELEGRAM_WEBHOOK_SECRET=<chuoi bi mat webhook 16+ ky tu>
BANK_ID=MB
ACCOUNT_NO=<so tai khoan>
ACCOUNT_NAME=<ten chu tai khoan>
REQUIRE_HTTPS=true
```

Luu y: khong commit `.env.local`, database that, backup co secrets, hoac thong tin tai khoan admin.

## Cau Truc Chinh

```text
src/app/page.tsx                     Trang chu marketing + giai dau gan day
src/app/dashboard/page.tsx            Dashboard organizer
src/app/tournament/[id]/page.tsx      Trang quan ly giai dau, can dang nhap va dung chu so huu
src/app/tournament/[id]/view/page.tsx Trang xem cong khai cho khach
src/app/tv/[id]/page.tsx              TV board
src/app/admin/page.tsx                Super admin
src/app/actions.ts                    Server actions cho giai dau/co thu/bracket
src/app/actions-match.ts              Server actions cho tran dau/diem so
src/lib/db.ts                         PostgreSQL adapter + schema init
src/lib/auth.ts                       Dang nhap/session user
src/lib/session.ts                    JWT
src/lib/request-security.ts           Helper security cho API
src/proxy.ts                          Route guard thay cho middleware
```

## Trang Demo Chinh

Du an co mot giai demo quan trong:

```text
/tournament/giai-billiards-svhn-2026-lan1-1787110831561/view
```

Nut `Xem demo truc tiep` o trang chu dang tro toi trang view cua giai demo nay.

## Trang Thai Bao Mat Hien Tai

Da hardening trong dot gan nhat:

- Next.js da nang len `16.3.3`.
- `npm audit --omit=dev` hien `0 vulnerabilities`.
- Session doi chieu lai user trong DB moi request, khong chi tin role trong token.
- Trang quan ly giai dau bat buoc dung chu so huu hoac super admin.
- Update/delete match/player khoa theo `tournament_id`.
- Telegram webhook bat buoc secret header va request VIP pending hop le.
- API nhay cam co same-origin check.
- Setup webhook khong con chay bang GET.
- Upload thumbnail kiem tra magic bytes.
- Security headers da them trong `next.config.ts`.

Viec van hanh con phai lam: doi/xoa tai khoan super admin mac dinh trong DB production va dam bao deploy qua HTTPS.

## Database Hien Tai

Tu 2026-10-15, ma nguon va tien trinh online thuoc user `kudo` tai `/home/kudo/apps/bicup`.
Huong dan quan tri/backup moi nhat: [docs/KUDO_USER_2026-10-15.md](docs/KUDO_USER_2026-10-15.md).

Domain van hanh: https://bicup.kudo.net.vn/ (user DirectAdmin `kudo`).
Chi tiet cau hinh domain: [docs/BICUP_DOMAIN_2026-10-15.md](docs/BICUP_DOMAIN_2026-10-15.md).

Release online ngay 2026-10-13 va cach rollback: [docs/DEPLOY_2026-10-13.md](docs/DEPLOY_2026-10-13.md).
Thong tin PM2 `kudo-beta` trong tai lieu release 2026-10-13 la lich su; hien dung PM2 `bicup` cua user `kudo`.

Local PostgreSQL va kiem thu ngay 2026-10-13: xem [docs/POSTGRES_LOCAL.md](docs/POSTGRES_LOCAL.md).
Local dung database rieng tren cong 5436, khong ket noi database production de test.

Runtime production hien dung PostgreSQL tren VPS `103.237.144.234`, database `kudobilliards`, user `kudo_app`, ket noi noi bo `127.0.0.1:5432`. Connection string nam trong `.env.local` tren VPS va `/root/kudo_pg.env`; khong commit secrets.

Script migrate SQLite -> PostgreSQL:

```text
scripts/migrate-sqlite-to-postgres.js
```

## Backup Gan Nhat

Backup truoc dot chuyen PostgreSQL:

```text
/Users/soluckyluke/Appsbox/Antigravityprojects/KudoBilliards_Backups/billiards_local_pre_pg_20261012_111120.db
/root/kudo-online-backups/billiards_pre_pg_20261012_111120.db
```

Backup cu truoc dot hardening:

```text
/Users/soluckyluke/Appsbox/Antigravityprojects/KudoBilliards_Backups/kudobilliards_pre_security_hardening_20260826_150216.tar.gz
```

Backup online truoc do:

```text
/root/kudo-online-backups/kudobilliards_online_full_20260822_104221.tar.gz
```

## Ghi Chu Cho Dev Moi

- Worktree hien co nhieu thay doi chua commit tu cac dot UI/bracket/security/PostgreSQL. Khong revert tuy tien.
- Online da deploy PostgreSQL va PM2 `kudo-beta` dang chay tai `http://103.237.144.234:3005/`.
- Next.js 16 da doi convention tu `middleware.ts` sang `proxy.ts`; repo hien dung `src/proxy.ts`.
- `AGENTS.md` do Next dev sinh lai, giu file nay trong commit de tree sach.
- Lint toan repo con no ky thuat cu; build production da pass.
