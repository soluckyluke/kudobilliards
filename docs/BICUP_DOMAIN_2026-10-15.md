# BiCup Domain - 2026-10-15

Later update: application ownership and execution have moved to user `kudo` at
`/home/kudo/apps/bicup`. See [KUDO_USER_2026-10-15.md](KUDO_USER_2026-10-15.md).
The original proxy-only arrangement below is historical; domain routing still
uses port 3005 but its backend now belongs to `kudo`.

- Primary site: https://bicup.kudo.net.vn/
- Login: https://bicup.kudo.net.vn/login
- DirectAdmin user: `kudo`; parent domain: `kudo.net.vn`.
- DNS A record verified: `103.237.144.234`; HTTPS certificate verified.
- Domain webroot: `/home/kudo/domains/bicup.kudo.net.vn/public_html`.
- Installed proxy configuration: `.htaccess`, owned by `kudo:kudo`, mode 0644.
- Source template: `scripts/bicup-domain.htaccess`.

LiteSpeed proxies requests to the existing application at `127.0.0.1:3005`.
HTTP redirects permanently to HTTPS. ACME challenge requests remain on the
hosting webroot for certificate renewal. No database migration or application
copy into the domain webroot was needed. The application process and source
remain at the active release documented in `DEPLOY_2026-10-13.md`; this is domain
routing under user `kudo`, not process isolation under that OS user.

The previous beta domain and IP access remain available. Use HTTPS for sign-in;
Secure cookies do not persist on the HTTP IP address. Existing accounts and
passwords are unchanged.

Verification completed: homepage 200, public demo 200, real `anna` sign-in to
dashboard, and authenticated dashboard reload. Database fingerprints match
before/after. No additional paid service was used.

Private VPS backup directory:
`/root/kudo-online-backups/bicup-domain-20261015/`.
Includes original webroot archive, parent-domain config copy, PostgreSQL dump
with checksum and database fingerprints. Do not expose these backups publicly.

To undo only this domain routing, remove the newly installed `.htaccess` and
restore the original webroot archive if needed. No restart or database restore
is needed to undo the proxy configuration. Keep the 3005 backend active while
either domain depends on it.
