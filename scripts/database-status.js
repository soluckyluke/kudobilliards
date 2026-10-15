const { Pool } = require('pg');
require('@next/env').loadEnvConfig(process.cwd());

async function main() {
  const pool = new Pool({ connectionString: process.env.DATABASE_URL, connectionTimeoutMillis: 5000 });
  try {
    const server = await pool.query('SELECT version(), current_database() AS database');
    const tables = ['users', 'tournaments', 'player_profiles', 'players', 'tables', 'wildcard_groups', 'matches', 'match_audits', 'vip_requests'];
    const result = { ...server.rows[0], tables: {} };
    for (const table of tables) {
      const rows = await pool.query(`SELECT COUNT(*)::int AS count, md5(COALESCE(string_agg(to_jsonb(t)::text, '' ORDER BY id), '')) AS fingerprint FROM "${table}" t`);
      result.tables[table] = rows.rows[0];
    }
    console.log(JSON.stringify(result, null, 2));
  } finally {
    await pool.end();
  }
}
main().catch(error => { console.error(error.message); process.exitCode = 1; });
