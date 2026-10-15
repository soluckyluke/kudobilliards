const fs = require('node:fs');
const path = require('node:path');
const { spawnSync } = require('node:child_process');
const crypto = require('node:crypto');
require('@next/env').loadEnvConfig(process.cwd());

if (!process.env.DATABASE_URL) throw new Error('DATABASE_URL is required');
const url = new URL(process.env.DATABASE_URL);
const file = process.argv[2] || path.join('backup', `postgres-${new Date().toISOString().replace(/[:.]/g, '-')}.dump`);
fs.mkdirSync(path.dirname(file), { recursive: true, mode: 0o700 });
if (fs.existsSync(file)) throw new Error('Backup destination already exists');
const result = spawnSync('pg_dump', ['--format=custom', '--no-owner', '--no-acl', '--file', file], {
  env: {
    ...process.env,
    PGHOST: url.hostname,
    PGPORT: url.port || '5432',
    PGUSER: decodeURIComponent(url.username),
    PGPASSWORD: decodeURIComponent(url.password),
    PGDATABASE: decodeURIComponent(url.pathname.slice(1)),
    ...(url.searchParams.has('sslmode') ? { PGSSLMODE: url.searchParams.get('sslmode') } : {}),
  },
  stdio: ['ignore', 'ignore', 'pipe'],
});
if (result.error || result.status !== 0) {
  if (fs.existsSync(file)) fs.unlinkSync(file);
  console.error(result.error?.message || result.stderr.toString());
  process.exit(1);
}
fs.chmodSync(file, 0o600);
const digest = crypto.createHash('sha256').update(fs.readFileSync(file)).digest('hex');
fs.writeFileSync(`${file}.sha256`, `${digest}  ${path.basename(file)}\n`, { mode: 0o600 });
console.log(`Backup saved: ${file}`);
