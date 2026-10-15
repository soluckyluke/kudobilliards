const { Pool } = require('pg');
const { execFileSync } = require('node:child_process');
const path = require('node:path');
require('@next/env').loadEnvConfig(process.cwd());

async function main() {
  const pool = new Pool({ connectionString: process.env.DATABASE_URL, connectionTimeoutMillis: 5000 });
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const result = await client.query('SELECT id, email, club_name, club_slug, role FROM users WHERE email IN ($1, $2) FOR UPDATE', ['atbilliards', 'anna']);
    const source = result.rows.find(row => row.email === 'atbilliards');
    if (!source || source.role !== 'organizer') throw new Error('Expected source organizer not found');
    if (result.rows.some(row => row.email === 'anna')) throw new Error('Username anna already exists');
    const counts = await client.query('SELECT (SELECT COUNT(*)::int FROM tournaments WHERE owner_id = $1) AS tournaments, (SELECT COUNT(*)::int FROM player_profiles WHERE club_id = $1) AS profiles', [source.id]);
    if (!process.argv.includes('--apply')) {
      console.log(JSON.stringify({ status: 'ready', account: source, owned: counts.rows[0] }));
      await client.query('ROLLBACK');
      return;
    }
    const backupIndex = process.argv.indexOf('--backup');
    const backupArgs = backupIndex >= 0 ? [process.argv[backupIndex + 1]] : [];
    if (backupArgs.some(value => !value)) throw new Error('Missing backup destination');
    execFileSync(process.execPath, [path.resolve('scripts/backup-postgres.js'), ...backupArgs], { stdio: 'inherit' });
    const updated = await client.query('UPDATE users SET email = $1, club_name = $2 WHERE id = $3 RETURNING id, email, club_name, club_slug, role, subscription_tier', ['anna', 'ANNA Billiards', source.id]);
    const after = await client.query('SELECT (SELECT COUNT(*)::int FROM tournaments WHERE owner_id = $1) AS tournaments, (SELECT COUNT(*)::int FROM player_profiles WHERE club_id = $1) AS profiles', [source.id]);
    if (JSON.stringify(counts.rows) !== JSON.stringify(after.rows)) throw new Error('Ownership changed unexpectedly');
    await client.query('COMMIT');
    console.log(JSON.stringify({ status: 'updated', account: updated.rows[0], owned: after.rows[0], password: 'unchanged' }));
  } catch (error) {
    await client.query('ROLLBACK');
    throw error;
  } finally {
    client.release();
    await pool.end();
  }
}
main().catch(error => { console.error(error.message); process.exitCode = 1; });
