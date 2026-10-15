const { Pool } = require('pg');
const crypto = require('node:crypto');
require('@next/env').loadEnvConfig(process.cwd());

async function main() {
  const base = process.argv[2] || 'http://127.0.0.1:3005';
  const url = new URL(base);
  if (!['127.0.0.1', 'localhost'].includes(url.hostname)) throw new Error('Authenticated smoke checks require loopback');
  const pool = new Pool({ connectionString: process.env.DATABASE_URL, connectionTimeoutMillis: 5000 });
  try {
    const rows = await pool.query("SELECT id, email, role FROM users WHERE role = 'super_admin' LIMIT 1");
    if (!rows.rowCount) throw new Error('No existing admin for read-only smoke check');
    const encode = value => Buffer.from(JSON.stringify(value)).toString('base64url');
    const body = `${encode({ alg: 'HS256', typ: 'JWT' })}.${encode({ ...rows.rows[0], exp: Date.now() + 60000 })}`;
    const token = `${body}.${crypto.createHmac('sha256', process.env.AUTH_SECRET).update(body).digest('base64url')}`;
    for (const route of ['/admin', '/dashboard', '/dashboard/profile', '/dashboard/upgrade', '/tournament/giai-billiards-svhn-2026-lan1-1787110831561']) {
      const response = await fetch(new URL(route, base), {
        headers: { Cookie: `kudo_auth=${token}` }, redirect: 'manual', signal: AbortSignal.timeout(15000),
      });
      if (response.status !== 200) throw new Error(`${route}: unexpected status ${response.status}`);
      const html = await response.text();
      if (html.includes('NEXT_HTTP_ERROR_FALLBACK;500')) throw new Error(`${route}: render failed`);
      console.log(`PASS ${route}: ${response.status}`);
    }
  } finally {
    await pool.end();
  }
}
main().catch(error => { console.error(error.message); process.exitCode = 1; });
