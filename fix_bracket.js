const db = require('better-sqlite3')('./data/billiards.db');
const matches = db.prepare(`
  SELECT m.id, m.round, m.position, m.bracket_type, p1.name as p1, p2.name as p2
  FROM matches m
  LEFT JOIN players p1 ON m.player1_id = p1.id
  LEFT JOIN players p2 ON m.player2_id = p2.id
  WHERE m.status = 'waiting' OR m.status = 'playing' OR m.status = 'done'
`).all();

const problem = matches.filter(m => (m.p1 && m.p1.includes('Huy')) || (m.p2 && m.p2.includes('PHAN')));
console.log(problem);
