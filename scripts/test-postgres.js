const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const Module = require('node:module');
const ts = require('typescript');
const Database = require('better-sqlite3');
require('@next/env').loadEnvConfig(process.cwd());
const destination = new URL(process.env.DATABASE_URL);
if (!['localhost', '127.0.0.1'].includes(destination.hostname) || !destination.pathname.endsWith('_local')) {
  throw new Error('Tests require a dedicated local database ending in _local.');
}

// Load actual server actions with only request/session and cache hooks replaced.
let actor;
const originalLoad = Module._load;
Module._load = function (id, parent, isMain) {
  if (id === 'next/cache') return { revalidatePath() {} };
  if (id === '@/lib/auth') return { getCurrentUser: async () => actor };
  if (id.startsWith('@/')) id = path.resolve('src', id.slice(2)) + '.ts';
  return originalLoad.call(this, id, parent, isMain);
};
require.extensions['.ts'] = function (module, file) {
  const source = fs.readFileSync(file, 'utf8');
  const output = ts.transpileModule(source, {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020, esModuleInterop: true },
  });
  module._compile(output.outputText, file);
};
const db = require('../src/lib/db.ts').default;
const actions = require('../src/app/actions.ts');
const matchActions = require('../src/app/actions-match.ts');
const sqlite = new Database(process.argv[2] || 'backup/postgres-20261013/kudobilliards-pre-postgres-20261013.sqlite', { readonly: true });

async function verifyMigration() {
  for (const { name } of sqlite.prepare("SELECT name FROM sqlite_master WHERE type='table'").all()) {
    if (name.startsWith('sqlite_')) continue;
    const oldRows = sqlite.prepare(`SELECT * FROM "${name}" ORDER BY id`).all();
    const newRows = await db.prepare(`SELECT * FROM "${name}" ORDER BY id`).all();
    assert.equal(newRows.length, oldRows.length, `${name}: row count`);
    for (let i = 0; i < oldRows.length; i++) {
      for (const [column, value] of Object.entries(oldRows[i])) {
        const actual = newRows[i][column];
        if (value != null && /(_at|_expiry)$/.test(column)) {
          const oldTime = Date.parse(/[Z+]/.test(value) ? value : value.replace(' ', 'T') + 'Z');
          assert.equal(Date.parse(actual), oldTime, `${name}.${column}: timestamp`);
        } else {
          assert.equal(actual, value, `${name}.${column}: value`);
        }
      }
    }
  }
  console.log('PASS migration: all rows and columns, scores, ranks and bracket links');
}

async function simulate(format, count, wildcards = 0) {
  const id = `pg-test-${format}-${count}-${wildcards}`;
  await db.prepare('INSERT INTO tournaments (id, name, owner_id, format, wildcard_slots) VALUES (?, ?, ?, ?, ?)')
    .run(id, id, actor.id, format, wildcards / 2);
  try {
    for (let i = 1; i <= count; i++) {
      const name = i <= 5 ? `An ${i}` : `Player ${i}`;
      await db.prepare('INSERT INTO players (id, tournament_id, name, rank, seed, seed_locked) VALUES (?, ?, ?, ?, ?, ?)')
        .run(`${id}-p${i}`, id, name, i % 2 ? 'H' : 'G', i <= 5 ? i : null, i <= 5 ? 1 : 0);
    }
    assert.equal((await actions.generateBracket(id, true)).success, true);
    const opening = await actions.getMatches(id);
    for (const match of opening.filter(m => m.round === 1 && m.bracket_type === 'winners')) {
      const seeds = await db.prepare('SELECT seed FROM players WHERE id IN (?, ?) AND seed_locked = 1').all(match.player1_id, match.player2_id);
      assert.ok(seeds.length <= 1, 'Seeded players must not meet in the opening round');
    }
    if (wildcards) {
      const result = await actions.addWildCardPlayers(id, Array.from({ length: wildcards }, (_, i) => `Wildcard ${i + 1}`));
      assert.equal(result.success, true, JSON.stringify(result));
    }
    let played = 0;
    for (let step = 0; step < 250; step++) {
      const matches = await actions.getMatches(id);
      if (matches.some(m => m.bracket_type === 'grand_final' && m.winner_id)) break;
      const ready = matches.filter(m => !m.winner_id && m.player1_id && m.player2_id && !m.player1_id.startsWith('BYE_') && !m.player2_id.startsWith('BYE_'));
      assert.ok(ready.length > 0, `Tournament stalled: ${id}`);
      const match = ready[0];
      assert.notEqual(match.player1_id, match.player2_id, 'No self-match');
      const winner = played % 2 ? match.player2_id : match.player1_id;
      const result = await matchActions.updateMatch(id, match.id, winner === match.player1_id ? 7 : 3, winner === match.player2_id ? 7 : 3, winner);
      assert.equal(result.success, true, JSON.stringify(result));
      played++;
    }
    const matches = await actions.getMatches(id);
    assert.ok(matches.some(m => m.bracket_type === 'grand_final' && m.winner_id), 'Final must finish');
    const knockout = matches.filter(m => m.phase === 'knockout');
    if (format.includes('top')) {
      const size = format.endsWith('top16') ? 16 : 8;
      assert.equal(knockout.length, size - 1);
      const entrants = knockout.filter(m => m.round === 1).flatMap(m => [m.player1_id, m.player2_id]);
      assert.equal(new Set(entrants).size, size, 'Unique knockout qualifiers');
    }
    console.log(`PASS simulation: ${format}, ${count} players, ${wildcards} wildcards, ${played} scored matches`);
  } finally {
    await db.prepare('DELETE FROM tournaments WHERE id = ?').run(id);
  }
}

async function main() {
  await verifyMigration();
  actor = { id: 'pg-test-admin', role: 'super_admin' };
  await db.prepare('INSERT INTO users (id, email, password, role) VALUES (?, ?, ?, ?)')
    .run(actor.id, 'pg-test-admin@example.invalid', 'test-only-no-login', actor.role);
  await assert.rejects(db.transaction(async () => {
    await db.prepare("INSERT INTO tournaments (id, name) VALUES ('pg-test-rollback', 'rollback')").run();
    throw new Error('Expected rollback');
  })(), /Expected rollback/);
  assert.equal(await actions.getTournament('pg-test-rollback'), undefined);
  console.log('PASS transaction rollback');
  const concurrentId = 'pg-test-concurrent';
  await db.prepare('INSERT INTO tournaments (id, name, owner_id, format) VALUES (?, ?, ?, ?)')
    .run(concurrentId, concurrentId, actor.id, 'single_elimination');
  for (let i = 0; i < 4; i++) {
    await db.prepare('INSERT INTO players (id, name, tournament_id, rank) VALUES (?, ?, ?, ?)')
      .run(`${concurrentId}-${i}`, `Concurrent ${i}`, concurrentId, 'H');
  }
  await db.prepare('INSERT INTO tables (id, tournament_id, name) VALUES (?, ?, ?)')
    .run('pg-test-table', concurrentId, 'Table 1');
  await actions.generateBracket(concurrentId);
  const firstRound = (await actions.getMatches(concurrentId)).filter(m => m.round === 1 && m.bracket_type === 'winners');
  const starts = await Promise.all(firstRound.map(m => matchActions.startMatch(concurrentId, m.id, 'pg-test-table')));
  assert.equal(starts.filter(r => r.success).length, 1, 'Only one match can claim the same table');
  const results = await Promise.all(firstRound.map(m => matchActions.updateMatch(concurrentId, m.id, 7, 2, m.player1_id)));
  assert.ok(results.every(r => r.success));
  const final = (await actions.getMatches(concurrentId)).find(m => m.bracket_type === 'grand_final');
  assert.deepEqual(new Set([final.player1_id, final.player2_id]), new Set(firstRound.map(m => m.player1_id)));
  const duplicates = await Promise.all([
    matchActions.updateMatch(concurrentId, final.id, 7, 2, final.player1_id),
    matchActions.updateMatch(concurrentId, final.id, 7, 2, final.player1_id),
  ]);
  assert.equal(duplicates.filter(r => r.success).length, 1, 'Duplicate result must be rejected');
  const testActor = actor;
  actor = { id: 'unrelated-user', role: 'organizer' };
  await assert.rejects(actions.requireOwnership(concurrentId), /Unauthorized/);
  actor = testActor;
  await db.prepare('DELETE FROM tournaments WHERE id = ?').run(concurrentId);
  console.log('PASS concurrency: table claim, branch advancement, duplicate scores; ownership isolation');
  for (const count of [16, 24, 32]) {
    await simulate('single_elimination', count);
    await simulate('double_elimination', count);
    await simulate('double_to_single_top4', count, 4);
  }
  await simulate('double_to_single_top16', 32, 4);
  await simulate('double_to_single_top4', 24, 0);
  await db.prepare('DELETE FROM player_profiles WHERE club_id = ?').run(actor.id);
  await db.prepare('DELETE FROM users WHERE id = ?').run(actor.id);
  await verifyMigration();
}
main().catch(error => { console.error(error); process.exitCode = 1; })
  .finally(async () => {
    if (actor) {
      await db.prepare('DELETE FROM tournaments WHERE owner_id = ?').run(actor.id);
      await db.prepare('DELETE FROM player_profiles WHERE club_id = ?').run(actor.id);
      await db.prepare('DELETE FROM users WHERE id = ?').run(actor.id);
    }
    sqlite.close();
    await db.close();
  });
