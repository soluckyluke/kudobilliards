# PostgreSQL Local - 2026-10-13

## Environment

- PostgreSQL 16.14 (Homebrew), already installed on this Mac.
- Dedicated cluster: `.local/postgres`, ignored by Git.
- Host: `127.0.0.1`, port: `5436`.
- Database: `kudobilliards_local`; application role: `kudo_app`, not a superuser.
- Random password saved in `.env.local`; TCP uses SCRAM authentication.
- Existing local app: http://localhost:3005/.
- No VPS changes or paid services were used for this local setup.

Start or stop the local database from the project root:

```bash
pg_ctl -D .local/postgres -l .local/postgres.log -o '-h 127.0.0.1 -p 5436 -k /tmp' start
pg_ctl -D .local/postgres stop -m fast
```

The cluster is persistent in the project folder, but does not automatically start
after a reboot. Start it before running the app. Do not deploy `.local/`.
`scripts/setup-postgres-local.js` is a one-time setup script for this Mac;
it refuses to replace an existing application role.

App start:

```bash
npm run dev -- -p 3005
```

If switching Node versions, run `npm rebuild better-sqlite3` before using the
SQLite migration/test tools; the PostgreSQL runtime does not use this native module.

## Backup and Migration

Private backup folder: `backup/postgres-20261013/`.
It contains the source archive including the original environment configuration
and a consistent SQLite backup taken using SQLite's backup command.
The archive reflects the state found at the beginning of this local setup,
including the PostgreSQL refactor that was already present.

Transferred and verified:

| Table | Rows |
| --- | ---: |
| users | 3 |
| tournaments | 8 |
| player_profiles | 279 |
| players | 184 |
| tables | 76 |
| wildcard_groups | 4 |
| matches | 399 |
| match_audits | 6 |
| vip_requests | 0 |

Use a consistent SQLite snapshot and a separate empty PostgreSQL database:

```bash
node scripts/migrate-sqlite-to-postgres.js /path/to/sqlite-backup.db
```

The script loads `.env.local`, checks that the destination tables are empty,
imports in a transaction and checks row counts. It no longer truncates data or
silently skips conflicting records. Invalid foreign keys cause rollback.
SQLite timestamps are interpreted as UTC. The original SQLite file is untouched.

PostgreSQL backup (custom format plus SHA-256):

```bash
node scripts/backup-postgres.js
```

Requires `pg_dump` from the PostgreSQL tools. Credentials are passed through the
process environment, not printed or placed in command-line arguments. Backups
contain personal data; keep the private `backup/` folder outside deployments.

## Verification

```bash
node scripts/test-postgres.js backup/postgres-20261013/kudobilliards-pre-postgres-20261013.sqlite
npm run build
```

The test uses real PostgreSQL queries and actual tournament actions; session and
Next cache hooks are replaced for the test process only. Tests compare every
imported column, timestamps and bracket links, verify rollback, and simulate:

- Single and double elimination with 16, 24 and 32 entrants.
- Hybrid Top 8 with those entrant counts, five seeds and four wildcard entrants.
- Hybrid Top 16 with 32 entrants and four wildcard entrants.
- Hybrid Top 8 with 24 entrants and unused wildcard reserves.

Temporary test tournaments and profiles are cleaned up. The legacy internal
format name `double_to_single_top4` represents Top 8 in the current application.

Corrections made during local validation: await branch advancement/BYE handling
and initial hybrid transition; PostgreSQL string literal in admin deletion;
serialize match start/result edits per tournament with row locks; reject duplicate
result submissions; serialize hybrid transition to prevent duplicate knockout trees.

Verified simultaneous table claims and match results, duplicate submissions and
ownership rejection. Browser checks passed for login, dashboard and demo public
view including player ranks and scored bracket. TypeScript and production build
passed. Tournament lookup indexes and bounded connection timeouts were added.
The test runner refuses non-local databases or database names without `_local`.
Deploy excludes `.local/`, backups and environment files.

Backup `backup/postgres-20261013/local-final.dump` was restored successfully into
a temporary database, checked (3 users, 8 tournaments, 184 players, 399 matches),
and the temporary database was removed. Source archive and SQLite snapshot remain
in the same private backup folder.

This is functional verification, not proof of capacity for 100 simultaneous BTC.
Production rollout needs a fresh production backup and migration plan; do not
overwrite production data with this local database. Keeping SQLite does not
provide automatic runtime fallback. Restore matching code and data together.
