const fs = require('node:fs');
const crypto = require('node:crypto');
const { Client } = require('pg');

async function main() {
  const client = new Client({ connectionString: 'postgresql://kudo_local@127.0.0.1:5436/postgres' });
  await client.connect();
  try {
    const existing = await client.query("SELECT 1 FROM pg_roles WHERE rolname = 'kudo_app'");
    if (existing.rowCount) throw new Error('Local role already exists; keep the existing configuration.');
    const password = crypto.randomBytes(32).toString('hex');
    await client.query(`CREATE ROLE kudo_app LOGIN PASSWORD '${password}'`);
    await client.query('ALTER DATABASE kudobilliards_local OWNER TO kudo_app');
    const envPath = '.env.local';
    let env = fs.existsSync(envPath) ? fs.readFileSync(envPath, 'utf8') : '';
    env = env.split(/\r?\n/).filter(line => !/^\s*(DATABASE_URL|PG_POOL_MAX)=/.test(line)).join('\n');
    env += `\nDATABASE_URL=postgresql://kudo_app:${password}@127.0.0.1:5436/kudobilliards_local\nPG_POOL_MAX=10\n`;
    fs.writeFileSync(envPath, env, { mode: 0o600 });
    fs.chmodSync(envPath, 0o600);
    const hbaPath = '.local/postgres/pg_hba.conf';
    const hba = fs.readFileSync(hbaPath, 'utf8').replace(/^(host\s+.*)\btrust\s*$/gm, '$1scram-sha-256');
    fs.writeFileSync(hbaPath, hba);
    await client.query('SELECT pg_reload_conf()');
    console.log('Local database configured; credentials saved privately in .env.local.');
  } finally {
    await client.end();
  }
}

main().catch(error => { console.error(error.message); process.exitCode = 1; });
