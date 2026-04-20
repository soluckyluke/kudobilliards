import db from './src/lib/db';
import { generateBracket } from './src/app/actions';
import { randomUUID } from 'crypto';

const run = async () => {
  const tournamentId = randomUUID();
  console.log("Tournament", tournamentId);
  db.prepare('INSERT INTO tournaments (id, name, status) VALUES (?, ?, ?)').run(tournamentId, 'Test 6 Players', 'draft');

  for (let i = 1; i <= 6; i++) {
    db.prepare('INSERT INTO players (id, tournament_id, name) VALUES (?, ?, ?)').run(randomUUID(), tournamentId, `Player ${i}`);
  }

  try {
    const start = Date.now();
    await generateBracket(tournamentId);
    console.log("Done in", Date.now() - start, "ms");
    const matches = db.prepare('SELECT round, position, player1_id, player2_id, winner_id FROM matches WHERE tournament_id = ?').all(tournamentId);
    console.log("Matches:", matches.length);
  } catch (err) {
    console.error("Error:", err);
  }
};
run();
