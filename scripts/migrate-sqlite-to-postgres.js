const fs = require('fs');
const path = require('path');
const Database = require('better-sqlite3');
const { Pool } = require('pg');

require('@next/env').loadEnvConfig(process.cwd());

const sqlitePath = process.argv[2] || path.join(process.cwd(), 'data', 'billiards.db');
const databaseUrl = process.env.DATABASE_URL;
if (!databaseUrl) throw new Error('DATABASE_URL is required');
if (!fs.existsSync(sqlitePath)) throw new Error(`SQLite file not found: ${sqlitePath}`);

const sqlite = new Database(sqlitePath, { readonly: true });
const pool = new Pool({ connectionString: databaseUrl });

const tableOrder = [
  'users',
  'tournaments',
  'player_profiles',
  'players',
  'tables',
  'wildcard_groups',
  'matches',
  'match_audits',
  'vip_requests',
];

function sqliteColumns(table) {
  return sqlite.prepare(`PRAGMA table_info(${table})`).all().map((c) => c.name);
}

async function pgColumns(client, table) {
  const res = await client.query(
    `SELECT column_name FROM information_schema.columns WHERE table_schema = 'public' AND table_name = $1 ORDER BY ordinal_position`,
    [table],
  );
  return res.rows.map((r) => r.column_name);
}

function normalizeValue(value) {
  if (value === undefined) return null;
  return value;
}

async function insertRows(client, table, rows, columns, overrides = {}) {
  if (rows.length === 0 || columns.length === 0) return;
  const quotedColumns = columns.map((c) => `"${c}"`).join(', ');
  const placeholders = columns.map((_, i) => `$${i + 1}`).join(', ');
  const sql = `INSERT INTO "${table}" (${quotedColumns}) VALUES (${placeholders})`;
  for (const row of rows) {
    const values = columns.map((c) => Object.prototype.hasOwnProperty.call(overrides, c) ? overrides[c] : normalizeValue(row[c]));
    await client.query(sql, values);
  }
}

async function ensureSchema(client) {
  await client.query(`
    CREATE TABLE IF NOT EXISTS users (
      id TEXT PRIMARY KEY, email TEXT UNIQUE NOT NULL, password TEXT NOT NULL, role TEXT NOT NULL,
      subscription_tier TEXT DEFAULT 'free', subscription_expiry TIMESTAMPTZ, club_name TEXT,
      club_slug TEXT, club_address TEXT, created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
    );
    CREATE UNIQUE INDEX IF NOT EXISTS idx_users_club_slug ON users(club_slug) WHERE club_slug IS NOT NULL;
    CREATE TABLE IF NOT EXISTS tournaments (
      id TEXT PRIMARY KEY, name TEXT NOT NULL, status TEXT NOT NULL DEFAULT 'draft', table_count INTEGER DEFAULT 0,
      thumbnail_url TEXT DEFAULT '/tournament-default.png', hybrid_stage TEXT DEFAULT 'main', wildcard_slots INTEGER DEFAULT 0,
      owner_id TEXT REFERENCES users(id) ON DELETE SET NULL, format TEXT DEFAULT 'double_elimination', created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
    );
    CREATE TABLE IF NOT EXISTS player_profiles (
      id TEXT PRIMARY KEY, name TEXT NOT NULL, elo_rating INTEGER DEFAULT 1000, matches_played INTEGER DEFAULT 0,
      wins INTEGER DEFAULT 0, club_id TEXT REFERENCES users(id) ON DELETE SET NULL, created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
    );
    CREATE TABLE IF NOT EXISTS players (
      id TEXT PRIMARY KEY, tournament_id TEXT NOT NULL REFERENCES tournaments(id) ON DELETE CASCADE, name TEXT NOT NULL,
      phone TEXT, rank TEXT, seed INTEGER, seed_locked INTEGER DEFAULT 0,
      profile_id TEXT REFERENCES player_profiles(id) ON DELETE SET NULL, created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
    );
    CREATE TABLE IF NOT EXISTS tables (
      id TEXT PRIMARY KEY, tournament_id TEXT NOT NULL REFERENCES tournaments(id) ON DELETE CASCADE, name TEXT NOT NULL, status TEXT DEFAULT 'available'
    );
    CREATE TABLE IF NOT EXISTS wildcard_groups (
      id TEXT PRIMARY KEY, tournament_id TEXT NOT NULL REFERENCES tournaments(id) ON DELETE CASCADE, label TEXT NOT NULL DEFAULT 'Wild Card', created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
    );
    CREATE TABLE IF NOT EXISTS matches (
      id TEXT PRIMARY KEY, tournament_id TEXT NOT NULL REFERENCES tournaments(id) ON DELETE CASCADE,
      round INTEGER NOT NULL, position INTEGER NOT NULL, player1_id TEXT REFERENCES players(id) ON DELETE SET NULL,
      player2_id TEXT REFERENCES players(id) ON DELETE SET NULL, score1 INTEGER DEFAULT 0, score2 INTEGER DEFAULT 0,
      winner_id TEXT REFERENCES players(id) ON DELETE SET NULL, next_match_id TEXT REFERENCES matches(id) ON DELETE SET NULL,
      bracket_type TEXT DEFAULT 'winners', phase TEXT DEFAULT 'main', loser_drop_match_id TEXT REFERENCES matches(id) ON DELETE SET NULL,
      table_id TEXT REFERENCES tables(id) ON DELETE SET NULL, status TEXT DEFAULT 'waiting', started_at TIMESTAMPTZ,
      ended_at TIMESTAMPTZ, wildcard_group_id TEXT REFERENCES wildcard_groups(id) ON DELETE SET NULL, created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
    );
    CREATE TABLE IF NOT EXISTS match_audits (
      id TEXT PRIMARY KEY, match_id TEXT NOT NULL REFERENCES matches(id) ON DELETE CASCADE,
      old_score1 INTEGER, old_score2 INTEGER, old_winner_id TEXT, new_score1 INTEGER, new_score2 INTEGER,
      new_winner_id TEXT, reason TEXT NOT NULL, created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
    );
    CREATE TABLE IF NOT EXISTS vip_requests (
      id TEXT PRIMARY KEY, user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      club_name TEXT, club_slug TEXT, email TEXT, amount INTEGER DEFAULT 299000, status TEXT DEFAULT 'pending',
      telegram_message_id INTEGER, created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP, resolved_at TIMESTAMPTZ
    );
  `);
}

async function main() {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    await client.query("SET LOCAL TIME ZONE 'UTC'");
    await ensureSchema(client);
    for (const table of tableOrder) {
      const result = await client.query(`SELECT COUNT(*)::int AS count FROM "${table}"`);
      if (result.rows[0].count !== 0) {
        throw new Error(`Target table ${table} is not empty. Use a separate empty database.`);
      }
    }

    const counts = {};
    for (const table of tableOrder) {
      const exists = sqlite.prepare("SELECT name FROM sqlite_master WHERE type='table' AND name = ?").get(table);
      if (!exists) {
        counts[table] = 0;
        continue;
      }
      const sCols = sqliteColumns(table);
      const pCols = await pgColumns(client, table);
      const common = pCols.filter((c) => sCols.includes(c));
      const rows = sqlite.prepare(`SELECT ${common.map((c) => `"${c}"`).join(', ')} FROM "${table}"`).all();
      if (table === 'matches') {
        await insertRows(client, table, rows, common, { next_match_id: null, loser_drop_match_id: null });
        for (const row of rows) {
          await client.query(
            'UPDATE matches SET next_match_id = $1, loser_drop_match_id = $2 WHERE id = $3',
            [row.next_match_id || null, row.loser_drop_match_id || null, row.id],
          );
        }
      } else {
        await insertRows(client, table, rows, common);
      }
      counts[table] = rows.length;
      const result = await client.query(`SELECT COUNT(*)::int AS count FROM "${table}"`);
      if (result.rows[0].count !== rows.length) throw new Error(`Count mismatch: ${table}`);
    }

    await client.query('COMMIT');
    console.log('migration_ok');
    for (const table of tableOrder) console.log(`${table}: ${counts[table] ?? 0}`);
  } catch (error) {
    await client.query('ROLLBACK');
    throw error;
  } finally {
    client.release();
    await pool.end();
    sqlite.close();
  }
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
