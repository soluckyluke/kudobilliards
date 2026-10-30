import { AsyncLocalStorage } from 'async_hooks';
import crypto from 'crypto';
import { Pool, PoolClient, QueryResult, types } from 'pg';

types.setTypeParser(20, (value) => Number(value));
types.setTypeParser(1082, (value) => value);
types.setTypeParser(1114, (value) => value);
types.setTypeParser(1184, (value) => value);

const DATABASE_URL = process.env.DATABASE_URL;
if (!DATABASE_URL) {
  throw new Error('DATABASE_URL environment variable is not set. PostgreSQL is required.');
}

const pool = new Pool({
  connectionString: DATABASE_URL,
  max: Number(process.env.PG_POOL_MAX || 10),
  connectionTimeoutMillis: 5000,
  idleTimeoutMillis: 30000,
});

const txStorage = new AsyncLocalStorage<PoolClient>();
let initPromise: Promise<void> | null = null;

function hashPassword(password: string) {
  const salt = crypto.randomBytes(16).toString('hex');
  const hash = crypto.scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${hash}`;
}

function normalizeSql(sql: string) {
  const raw = sql.trim();
  const wasInsertOrIgnore = /^INSERT\s+OR\s+IGNORE\s+INTO\s+/i.test(raw);
  let text = raw.replace(/^INSERT\s+OR\s+IGNORE\s+INTO\s+/i, 'INSERT INTO ');

  text = text.replace(/datetime\('now',\s*'\+30 days'\)/gi, "NOW() + INTERVAL '30 days'");

  let index = 1;
  let inSingle = false;
  let inDouble = false;
  let inLineComment = false;
  let inBlockComment = false;
  let result = '';

  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    const next = text[i + 1];

    if (inLineComment) {
      result += ch;
      if (ch === '\n') inLineComment = false;
      continue;
    }
    if (inBlockComment) {
      result += ch;
      if (ch === '*' && next === '/') {
        result += next;
        i++;
        inBlockComment = false;
      }
      continue;
    }
    if (!inSingle && !inDouble && ch === '-' && next === '-') {
      result += ch + next;
      i++;
      inLineComment = true;
      continue;
    }
    if (!inSingle && !inDouble && ch === '/' && next === '*') {
      result += ch + next;
      i++;
      inBlockComment = true;
      continue;
    }
    if (!inDouble && ch === "'") {
      result += ch;
      if (inSingle && next === "'") {
        result += next;
        i++;
      } else {
        inSingle = !inSingle;
      }
      continue;
    }
    if (!inSingle && ch === '"') {
      result += ch;
      inDouble = !inDouble;
      continue;
    }
    if (!inSingle && !inDouble && ch === '?') {
      result += `$${index++}`;
      continue;
    }
    result += ch;
  }

  if (wasInsertOrIgnore && !/\bON\s+CONFLICT\b/i.test(result)) {
    result += ' ON CONFLICT DO NOTHING';
  }

  return result;
}

async function initialize() {
  if (initPromise) return initPromise;
  initPromise = (async () => {
    await pool.query(`
      CREATE TABLE IF NOT EXISTS users (
        id TEXT PRIMARY KEY,
        email TEXT UNIQUE NOT NULL,
        password TEXT NOT NULL,
        role TEXT NOT NULL,
        subscription_tier TEXT DEFAULT 'free',
        subscription_expiry TIMESTAMPTZ,
        club_name TEXT,
        club_slug TEXT,
        club_address TEXT,
        created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
      );

      CREATE UNIQUE INDEX IF NOT EXISTS idx_users_club_slug
        ON users(club_slug)
        WHERE club_slug IS NOT NULL;

      CREATE TABLE IF NOT EXISTS tournaments (
        id TEXT PRIMARY KEY,
        name TEXT NOT NULL,
        status TEXT NOT NULL DEFAULT 'draft',
        table_count INTEGER DEFAULT 0,
        thumbnail_url TEXT DEFAULT '/tournament-default.png',
        hybrid_stage TEXT DEFAULT 'main',
        wildcard_slots INTEGER DEFAULT 0,
        owner_id TEXT REFERENCES users(id) ON DELETE SET NULL,
        format TEXT DEFAULT 'double_elimination',
        created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
      );

      CREATE TABLE IF NOT EXISTS player_profiles (
        id TEXT PRIMARY KEY,
        name TEXT NOT NULL,
        elo_rating INTEGER DEFAULT 1000,
        matches_played INTEGER DEFAULT 0,
        wins INTEGER DEFAULT 0,
        club_id TEXT REFERENCES users(id) ON DELETE SET NULL,
        created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
      );

      CREATE TABLE IF NOT EXISTS players (
        id TEXT PRIMARY KEY,
        tournament_id TEXT NOT NULL REFERENCES tournaments(id) ON DELETE CASCADE,
        name TEXT NOT NULL,
        phone TEXT,
        rank TEXT,
        seed INTEGER,
        seed_locked INTEGER DEFAULT 0,
        profile_id TEXT REFERENCES player_profiles(id) ON DELETE SET NULL,
        created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
      );

      CREATE TABLE IF NOT EXISTS tables (
        id TEXT PRIMARY KEY,
        tournament_id TEXT NOT NULL REFERENCES tournaments(id) ON DELETE CASCADE,
        name TEXT NOT NULL,
        status TEXT DEFAULT 'available'
      );

      CREATE TABLE IF NOT EXISTS wildcard_groups (
        id TEXT PRIMARY KEY,
        tournament_id TEXT NOT NULL REFERENCES tournaments(id) ON DELETE CASCADE,
        label TEXT NOT NULL DEFAULT 'Wild Card',
        created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
      );

      CREATE TABLE IF NOT EXISTS matches (
        id TEXT PRIMARY KEY,
        tournament_id TEXT NOT NULL REFERENCES tournaments(id) ON DELETE CASCADE,
        round INTEGER NOT NULL,
        position INTEGER NOT NULL,
        player1_id TEXT REFERENCES players(id) ON DELETE SET NULL,
        player2_id TEXT REFERENCES players(id) ON DELETE SET NULL,
        score1 INTEGER DEFAULT 0,
        score2 INTEGER DEFAULT 0,
        winner_id TEXT REFERENCES players(id) ON DELETE SET NULL,
        next_match_id TEXT REFERENCES matches(id) ON DELETE SET NULL,
        bracket_type TEXT DEFAULT 'winners',
        phase TEXT DEFAULT 'main',
        loser_drop_match_id TEXT REFERENCES matches(id) ON DELETE SET NULL,
        table_id TEXT REFERENCES tables(id) ON DELETE SET NULL,
        status TEXT DEFAULT 'waiting',
        started_at TIMESTAMPTZ,
        ended_at TIMESTAMPTZ,
        wildcard_group_id TEXT REFERENCES wildcard_groups(id) ON DELETE SET NULL,
        created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
      );

      CREATE TABLE IF NOT EXISTS match_audits (
        id TEXT PRIMARY KEY,
        match_id TEXT NOT NULL REFERENCES matches(id) ON DELETE CASCADE,
        old_score1 INTEGER,
        old_score2 INTEGER,
        old_winner_id TEXT,
        new_score1 INTEGER,
        new_score2 INTEGER,
        new_winner_id TEXT,
        reason TEXT NOT NULL,
        created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
      );

      CREATE TABLE IF NOT EXISTS vip_requests (
        id TEXT PRIMARY KEY,
        user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        club_name TEXT,
        club_slug TEXT,
        email TEXT,
        amount INTEGER DEFAULT 299000,
        status TEXT DEFAULT 'pending',
        telegram_message_id INTEGER,
        created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
        resolved_at TIMESTAMPTZ
      );

      CREATE INDEX IF NOT EXISTS idx_tournaments_owner ON tournaments(owner_id);
      CREATE INDEX IF NOT EXISTS idx_players_tournament ON players(tournament_id);
      CREATE INDEX IF NOT EXISTS idx_matches_tournament ON matches(tournament_id);
      CREATE INDEX IF NOT EXISTS idx_matches_next ON matches(next_match_id);
      CREATE INDEX IF NOT EXISTS idx_matches_loser_drop ON matches(loser_drop_match_id);
      CREATE INDEX IF NOT EXISTS idx_tables_tournament ON tables(tournament_id);
      CREATE INDEX IF NOT EXISTS idx_profiles_club ON player_profiles(club_id);

      -- FEAT-1: cơ sở CLB + lịch/địa điểm giải (chỉ thêm, chạy lại nhiều lần an toàn)
      CREATE TABLE IF NOT EXISTS club_venues (
        id TEXT PRIMARY KEY,
        club_id TEXT REFERENCES users(id) ON DELETE CASCADE,
        name TEXT NOT NULL,
        address TEXT NOT NULL,
        sort_order INTEGER DEFAULT 0,
        created_at TIMESTAMPTZ DEFAULT now()
      );
      CREATE INDEX IF NOT EXISTS idx_club_venues_club ON club_venues(club_id);
      ALTER TABLE tournaments ADD COLUMN IF NOT EXISTS starts_at TIMESTAMPTZ;
      ALTER TABLE tournaments ADD COLUMN IF NOT EXISTS ends_at TIMESTAMPTZ;
      ALTER TABLE tournaments ADD COLUMN IF NOT EXISTS venue_id TEXT REFERENCES club_venues(id) ON DELETE SET NULL;

      -- FEAT-2: số cơ thủ tối đa + nội dung thi đấu (chỉ thêm, NULL = giải cũ chưa khai báo)
      ALTER TABLE tournaments ADD COLUMN IF NOT EXISTS max_players INTEGER;
      ALTER TABLE tournaments ADD COLUMN IF NOT EXISTS game_type TEXT;
      ALTER TABLE tournaments ADD COLUMN IF NOT EXISTS rank_from TEXT;
      ALTER TABLE tournaments ADD COLUMN IF NOT EXISTS rank_to TEXT;
      ALTER TABLE tournaments ADD COLUMN IF NOT EXISTS break_rule TEXT;
      ALTER TABLE tournaments ADD COLUMN IF NOT EXISTS race_to INTEGER;

      CREATE TABLE IF NOT EXISTS knockout_draw_audits (
        id TEXT PRIMARY KEY,
        tournament_id TEXT NOT NULL REFERENCES tournaments(id) ON DELETE CASCADE,
        actor_id TEXT REFERENCES users(id) ON DELETE SET NULL,
        mode TEXT NOT NULL,
        seeds JSONB NOT NULL,
        previous_slots JSONB NOT NULL,
        slots JSONB NOT NULL,
        created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
      );
      CREATE INDEX IF NOT EXISTS idx_knockout_draw_audits_tournament
        ON knockout_draw_audits(tournament_id, created_at DESC);
    `);

    if (process.env.NODE_ENV !== 'production') {
      const existing = await pool.query('SELECT id FROM users WHERE email = $1', ['superadmin@billiards.com']);
      if (existing.rowCount === 0) {
        await pool.query(
          'INSERT INTO users (id, email, password, role) VALUES ($1, $2, $3, $4) ON CONFLICT DO NOTHING',
          ['user_admin_1', 'superadmin@billiards.com', hashPassword('admin123'), 'super_admin'],
        );
      }
    }
  })();
  return initPromise;
}

function currentClient() {
  return txStorage.getStore();
}

async function query(sql: string, params: unknown[] = []): Promise<QueryResult> {
  await initialize();
  const client = currentClient();
  const text = normalizeSql(sql);
  return client ? client.query(text, params) : pool.query(text, params);
}

class PreparedStatement {
  constructor(private sql: string) {}

  async get(...params: unknown[]) {
    const result = await query(this.sql, params);
    return result.rows[0];
  }

  async all(...params: unknown[]) {
    const result = await query(this.sql, params);
    return result.rows;
  }

  async run(...params: unknown[]) {
    const result = await query(this.sql, params);
    return {
      changes: result.rowCount ?? 0,
      rowCount: result.rowCount ?? 0,
      rows: result.rows,
    };
  }
}

const db = {
  prepare(sql: string) {
    return new PreparedStatement(sql);
  },

  async exec(sql: string) {
    await query(sql);
  },

  transaction<TArgs extends unknown[], TResult>(fn: (...args: TArgs) => TResult | Promise<TResult>) {
    return async (...args: TArgs): Promise<TResult> => {
      await initialize();
      const existingClient = currentClient();
      if (existingClient) return fn(...args);

      const client = await pool.connect();
      try {
        await client.query('BEGIN');
        const result = await txStorage.run(client, () => fn(...args));
        await client.query('COMMIT');
        return result;
      } catch (error) {
        await client.query('ROLLBACK');
        throw error;
      } finally {
        client.release();
      }
    };
  },

  async close() {
    await pool.end();
  },
};

export default db;
