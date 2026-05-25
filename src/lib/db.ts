import Database from 'better-sqlite3';
import path from 'path';
import fs from 'fs';

// Ensure the data directory exists
const dataDir = path.join(process.cwd(), 'data');
if (!fs.existsSync(dataDir)) {
  fs.mkdirSync(dataDir, { recursive: true });
}

const db = new Database(path.join(dataDir, 'billiards.db'));
db.pragma('journal_mode = WAL');

// Initialize the schema if it doesn't exist
db.exec(`
  CREATE TABLE IF NOT EXISTS tournaments (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    status TEXT NOT NULL DEFAULT 'draft',
    table_count INTEGER DEFAULT 0,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
  );

  CREATE TABLE IF NOT EXISTS players (
    id TEXT PRIMARY KEY,
    tournament_id TEXT NOT NULL,
    name TEXT NOT NULL,
    seed INTEGER,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (tournament_id) REFERENCES tournaments (id) ON DELETE CASCADE
  );

  CREATE TABLE IF NOT EXISTS tables (
    id TEXT PRIMARY KEY,
    tournament_id TEXT NOT NULL,
    name TEXT NOT NULL,
    status TEXT DEFAULT 'available',
    FOREIGN KEY (tournament_id) REFERENCES tournaments (id) ON DELETE CASCADE
  );

  CREATE TABLE IF NOT EXISTS matches (
    id TEXT PRIMARY KEY,
    tournament_id TEXT NOT NULL,
    round INTEGER NOT NULL,
    position INTEGER NOT NULL,
    player1_id TEXT,
    player2_id TEXT,
    score1 INTEGER DEFAULT 0,
    score2 INTEGER DEFAULT 0,
    winner_id TEXT,
    next_match_id TEXT,
    bracket_type TEXT DEFAULT 'winners',
    loser_drop_match_id TEXT,
    table_id TEXT,
    status TEXT DEFAULT 'waiting',
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (tournament_id) REFERENCES tournaments (id) ON DELETE CASCADE,
    FOREIGN KEY (player1_id) REFERENCES players (id) ON DELETE SET NULL,
    FOREIGN KEY (player2_id) REFERENCES players (id) ON DELETE SET NULL,
    FOREIGN KEY (winner_id) REFERENCES players (id) ON DELETE SET NULL,
    FOREIGN KEY (next_match_id) REFERENCES matches (id) ON DELETE SET NULL,
    FOREIGN KEY (loser_drop_match_id) REFERENCES matches (id) ON DELETE SET NULL,
    FOREIGN KEY (table_id) REFERENCES tables (id) ON DELETE SET NULL
  );

  CREATE TABLE IF NOT EXISTS match_audits (
    id TEXT PRIMARY KEY,
    match_id TEXT NOT NULL,
    old_score1 INTEGER,
    old_score2 INTEGER,
    old_winner_id TEXT,
    new_score1 INTEGER,
    new_score2 INTEGER,
    new_winner_id TEXT,
    reason TEXT NOT NULL,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (match_id) REFERENCES matches (id) ON DELETE CASCADE
  );

  CREATE TABLE IF NOT EXISTS users (
    id TEXT PRIMARY KEY,
    email TEXT UNIQUE NOT NULL,
    password TEXT NOT NULL,
    role TEXT NOT NULL,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
  );
`);

try {
  db.exec('ALTER TABLE tournaments ADD COLUMN owner_id TEXT');
} catch (error: any) {
  if (!error.message.includes('duplicate column name')) {
     console.error('Error adding owner_id to tournaments', error);
  }
}

import crypto from 'crypto';

function hashPassword(password: string) {
    const salt = crypto.randomBytes(16).toString('hex');
    const hash = crypto.scryptSync(password, salt, 64).toString('hex');
    return `${salt}:${hash}`;
}

const defaultAdmin = db.prepare('SELECT * FROM users WHERE email = ?').get('superadmin@billiards.com');
if (!defaultAdmin) {
    db.prepare('INSERT INTO users (id, email, password, role) VALUES (?, ?, ?, ?)').run(
        'user_admin_1', 'superadmin@billiards.com', hashPassword('admin123'), 'super_admin'
    );
}

const defaultOrg = db.prepare('SELECT * FROM users WHERE email = ?').get('atbilliards');
if (!defaultOrg) {
    db.prepare('INSERT INTO users (id, email, password, role) VALUES (?, ?, ?, ?)').run(
        'user_org_1', 'atbilliards', hashPassword('123456'), 'organizer'
    );
}

try {
  db.prepare('ALTER TABLE matches ADD COLUMN bracket_type TEXT DEFAULT "winners"').run();
} catch (e) {}
try {
  db.prepare('ALTER TABLE matches ADD COLUMN loser_drop_match_id TEXT REFERENCES matches (id) ON DELETE SET NULL').run();
} catch (e) {}
try {
  db.prepare('ALTER TABLE tournaments ADD COLUMN table_count INTEGER DEFAULT 0').run();
} catch (e) {}
try {
  db.prepare('ALTER TABLE matches ADD COLUMN table_id TEXT REFERENCES tables (id) ON DELETE SET NULL').run();
} catch (e) {}
try {
  db.prepare('ALTER TABLE matches ADD COLUMN status TEXT DEFAULT "waiting"').run();
} catch (e) {}
try {
  db.prepare('ALTER TABLE matches ADD COLUMN started_at DATETIME').run();
} catch (e) {}
try {
  db.prepare('ALTER TABLE matches ADD COLUMN ended_at DATETIME').run();
} catch (e) {}
try {
  db.prepare("ALTER TABLE tournaments ADD COLUMN format TEXT DEFAULT 'double_elimination'").run();
} catch (e) {}

// SaaS Phase 1 Migrations
try {
  db.prepare('ALTER TABLE users ADD COLUMN subscription_tier TEXT DEFAULT "free"').run();
} catch (e) {}
try {
  db.prepare('ALTER TABLE users ADD COLUMN subscription_expiry DATETIME').run();
} catch (e) {}
try {
  db.prepare('ALTER TABLE users ADD COLUMN club_name TEXT').run();
} catch (e) {}
try {
  db.prepare('ALTER TABLE users ADD COLUMN club_slug TEXT').run();
} catch (e) {}
try {
  db.prepare('CREATE UNIQUE INDEX IF NOT EXISTS idx_users_club_slug ON users(club_slug) WHERE club_slug IS NOT NULL').run();
} catch (e) {}
try {
  db.prepare('ALTER TABLE users ADD COLUMN club_address TEXT').run();
} catch (e) {}

// SaaS Phase 2: Elo Ranking System Migrations
db.prepare(`
  CREATE TABLE IF NOT EXISTS player_profiles (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    elo_rating INTEGER DEFAULT 1000,
    matches_played INTEGER DEFAULT 0,
    wins INTEGER DEFAULT 0,
    club_id TEXT REFERENCES users(id) ON DELETE SET NULL,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
  )
`).run();

try {
  db.prepare('ALTER TABLE players ADD COLUMN profile_id TEXT REFERENCES player_profiles(id) ON DELETE SET NULL').run();
} catch (e) {}

// SaaS Phase 1: VIP Request Tracking
db.prepare(`
  CREATE TABLE IF NOT EXISTS vip_requests (
    id TEXT PRIMARY KEY,
    user_id TEXT NOT NULL,
    club_name TEXT,
    club_slug TEXT,
    email TEXT,
    amount INTEGER DEFAULT 299000,
    status TEXT DEFAULT 'pending',
    telegram_message_id INTEGER,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    resolved_at DATETIME,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
  )
`).run();

// Wild Card Feature: Track Wild Card groups
db.prepare(`
  CREATE TABLE IF NOT EXISTS wildcard_groups (
    id TEXT PRIMARY KEY,
    tournament_id TEXT NOT NULL,
    label TEXT NOT NULL DEFAULT 'Wild Card',
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (tournament_id) REFERENCES tournaments (id) ON DELETE CASCADE
  )
`).run();

try {
  db.prepare('ALTER TABLE matches ADD COLUMN wildcard_group_id TEXT REFERENCES wildcard_groups(id) ON DELETE SET NULL').run();
} catch (e) {}

export default db;
