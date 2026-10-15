# Security Audit - KudoBilliards - 2026-08-27

Tai lieu nay tom tat nhung diem da kiem tra theo huong pentest co kiem soat va cac ban va da trien khai. Khong bao gom huong dan khai thac chi tiet.

## Pham Vi Da Kiem Tra

- Dang nhap, session, JWT, cookie.
- Phan quyen dashboard/admin/tournament.
- Server actions quan ly match/player/bracket.
- API route cong khai.
- Telegram webhook/VIP approval.
- Upload thumbnail.
- Dependency audit.
- Security headers.
- Mot so huong tan cong gia lap: webhook fake, thao tac GET endpoint nhay cam, API test khong dang nhap.

## Loi/Rui Ro Da Fix

| Muc | Van de | Trang thai |
|---|---|---|
| Critical | Next.js 16.2.4 co nhieu advisory high | Da nang len 16.3.3 |
| Critical | Webhook Telegram tin callback khong co secret | Da bat buoc secret header |
| High | Callback VIP cu duyet theo userId, khong requestId | Da loai bo |
| High | Client co the gui amount khi request VIP | Server tu quyet amount |
| High | Trang quan ly giai dau chua check ownership khi mo page | Da them `canManageTournament` |
| High | Update match/player theo id don le | Da khoa them `tournament_id` |
| High | Token cu van giu role sau khi user bi doi/xoa | `getCurrentUser` doi chieu lai DB moi request |
| Medium | Login tiet lo tai khoan ton tai | Dung thong bao chung |
| Medium | Password compare khong timing-safe | Da dung `crypto.timingSafeEqual` |
| Medium | Setup webhook bang GET | GET tra 405, thao tac dung POST/DELETE |
| Medium | API test Telegram public | Can super admin |
| Medium | Upload thumbnail chi tin MIME | Da kiem tra magic bytes |
| Medium | Thieu security headers | Da them CSP, XFO, nosniff, Referrer-Policy, Permissions-Policy |

## Ket Qua Test

Da chay:

```bash
npm run build
npm audit --omit=dev
```

Ket qua:

- Build production pass.
- Audit production dependencies: `0 vulnerabilities`.

Da test request gia lap tren localhost:

```text
GET /api/setup-webhook -> 405
GET /api/test-telegram without login -> 401
POST /api/telegram-webhook without secret -> 401
HEAD / -> co security headers
```

## Checklist Bat Buoc Truoc Production

- Doi mat khau/xoa tai khoan super admin mac dinh dang ton tai trong DB.
- Dam bao `AUTH_SECRET` random 32+ ky tu, khong dung chuoi demo.
- Dam bao `TELEGRAM_WEBHOOK_SECRET` random 16+ ky tu.
- Chay production qua HTTPS va giu `REQUIRE_HTTPS=true`.
- Goi lai `POST /api/setup-webhook` sau deploy de Telegram set secret token.
- Kiem tra file backup khong public va co phan quyen dung.
- Khong public `.env.local`, `data/billiards.db`, `*.tar.gz`, upload backup.
- Chay `npm audit --omit=dev` sau moi lan update dependency.

## Rui Ro Con Lai

- Rate limit login hien la in-memory, chua ben vung khi restart/multi-instance.
- SQLite phu hop prototype/single VPS, chua ly tuong cho SaaS multi-tenant lon.
- Chua co audit log day du cho tat ca admin action.
- Chua co reset password/change password UI chinh thuc.
- CSP con can `'unsafe-inline'`/`'unsafe-eval'` vi UI/dev framework hien tai; nen siet tiep khi on dinh.
- Lint toan repo con fail do no ky thuat cu, khong phai tat ca la loi bao mat.

## File Bao Mat Lien Quan

```text
src/lib/auth.ts
src/lib/session.ts
src/lib/request-security.ts
src/proxy.ts
src/app/api/request-vip/route.ts
src/app/api/setup-webhook/route.ts
src/app/api/telegram-webhook/route.ts
src/app/api/test-telegram/route.ts
src/app/actions.ts
src/app/actions-match.ts
src/lib/byes.ts
next.config.ts
```
