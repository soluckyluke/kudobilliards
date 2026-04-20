import db from './src/lib/db';
import { generateBracket } from './src/app/actions';
import { randomUUID } from 'crypto';

const tournamentId = randomUUID();
db.prepare('INSERT INTO tournaments (id, name, status) VALUES (?, ?, ?)').run(tournamentId, 'Test 6 Players', 'draft');

for (let i = 1; i <= 6; i++) {
  db.prepare('INSERT INTO players (id, tournament_id, name) VALUES (?, ?, ?)').run(randomUUID(), tournamentId, `Player ${i}`);
}

generateBracket(tournamentId).then(res => console.log(res));
const matches = db.prepare('SELECT round, position, player1_id, player2_id FROM matches WHERE tournament_id = ? AND bracket_type = ?').all(tournamentId, 'winners');
console.log("WB Matches:", matches.length);

