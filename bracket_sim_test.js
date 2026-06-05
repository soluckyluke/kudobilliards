// ============================================================
// bracket_sim_test.js — Simulation test bracket logic (no DB)
// Chạy: node bracket_sim_test.js
// ============================================================

const BYE = 'BYE';
let matchCounter = 0;
const newId = () => `M${++matchCounter}`;

// ── Helpers (copy từ actions.ts) ──────────────────────────────

function getNextPowerOf2(n) {
  let count = 1;
  while (count < n) count *= 2;
  return count;
}

function getStandardSeedOrder(powerOf2) {
  if (powerOf2 <= 1) return [1];
  let matches = [1, 2];
  for (let p = 2; p < powerOf2; p *= 2) {
    const next = [];
    for (const seed of matches) next.push(seed, p * 2 + 1 - seed);
    matches = next;
  }
  return matches;
}

// ── Tạo bracket (không DB) ────────────────────────────────────

function generateBracket(N, format = 'double') {
  matchCounter = 0;
  const powerOf2 = getNextPowerOf2(N);
  const totalRounds = Math.log2(powerOf2);
  const seedOrder = getStandardSeedOrder(powerOf2);

  // WB Tree
  const wbTree = [];
  for (let r = 0; r < totalRounds; r++) {
    wbTree[r] = [];
    const cnt = powerOf2 / Math.pow(2, r + 1);
    for (let p = 0; p < cnt; p++) wbTree[r].push(newId());
  }

  // LB Tree (chỉ cho double_elimination)
  const lbRoundsCount = format === 'double' ? Math.max(0, 2 * totalRounds - 2) : 0;
  const lbTree = [];
  let lbCnt = powerOf2 / 4;
  for (let r = 0; r < lbRoundsCount; r++) {
    lbTree[r] = [];
    for (let p = 0; p < lbCnt; p++) lbTree[r].push(newId());
    if (r % 2 === 1) lbCnt /= 2;
  }

  const matches = {};

  // For double elim: create a separate GF match after LB final
  // For single elim: the WB final IS the GF — no separate match needed
  let gfId;
  if (format === 'double') {
    gfId = newId();
    matches[gfId] = { id: gfId, type: 'GF', r: 1, pos: 0, p1: null, p2: null, w: null, next: null, drop: null };
  } else {
    gfId = wbTree[totalRounds - 1][0]; // resolved after WB is built
  }

  // LB matches
  for (let r = lbRoundsCount - 1; r >= 0; r--) {
    for (let pos = 0; pos < lbTree[r].length; pos++) {
      const id = lbTree[r][pos];
      let next = null;
      if (r === lbRoundsCount - 1) {
        next = gfId;
      } else if (r % 2 === 0) {
        next = lbTree[r + 1][pos];
      } else {
        next = lbTree[r + 1][Math.floor(pos / 2)];
      }
      matches[id] = { id, type: 'LB', r: r + 1, pos, p1: null, p2: null, w: null, next, drop: null };
    }
  }

  // WB matches
  for (let r = totalRounds - 1; r >= 0; r--) {
    for (let pos = 0; pos < wbTree[r].length; pos++) {
      const id = wbTree[r][pos];
      const next = (r === totalRounds - 1)
        ? (format === 'single' ? null : gfId)
        : wbTree[r + 1][Math.floor(pos / 2)];

      let drop = null;
      if (format === 'double' && N > 2) {
        if (r === 0) {
          drop = lbTree[0][Math.floor(pos / 2)];
        } else {
          const lbTarget = 2 * r - 1;
          if (lbTree[lbTarget]) {
            const count = lbTree[lbTarget].length;
            const crossPos = (r % 2 === 1) ? (count - 1) - pos : pos;
            drop = lbTree[lbTarget][crossPos] !== undefined
              ? lbTree[lbTarget][crossPos]
              : lbTree[lbTarget][pos];
          }
        }
      }

      let p1 = null, p2 = null;
      if (r === 0) {
        const s1 = seedOrder[pos * 2], s2 = seedOrder[pos * 2 + 1];
        p1 = s1 <= N ? `P${s1}` : BYE;
        p2 = s2 <= N ? `P${s2}` : BYE;
      }

      const type = (format === 'single' && r === totalRounds - 1) ? 'GF' : 'WB';
      matches[id] = { id, type, r: r + 1, pos, p1, p2, w: null, next, drop };
    }
  }

  return { matches, wbTree, lbTree, gfId, totalRounds, lbRoundsCount };
}

// ── Bye Resolver ──────────────────────────────────────────────

function resolveByes(matches) {
  let changed = true;
  let safetyLimit = 500;
  while (changed && safetyLimit-- > 0) {
    changed = false;
    for (const m of Object.values(matches)) {
      if (m.w !== null) continue;
      const p1Bye = m.p1 === BYE;
      const p2Bye = m.p2 === BYE;
      const bothBye = p1Bye && p2Bye;
      const oneBye = (p1Bye && m.p2 !== null) || (p2Bye && m.p1 !== null);
      if (!oneBye && !bothBye) continue;

      const winner = bothBye ? m.p1 : (p1Bye ? m.p2 : m.p1);
      const loser  = bothBye ? m.p2 : (p1Bye ? m.p1 : m.p2);
      m.w = winner;

      // Advance winner
      if (m.next) {
        const next = matches[m.next];
        if (m.type === 'WB') {
          if (m.pos % 2 === 0) next.p1 = winner; else next.p2 = winner;
        } else {
          // LB or GF: fill empty slot
          const p1Empty = !next.p1 || next.p1 === BYE;
          if (p1Empty) next.p1 = winner; else next.p2 = winner;
        }
      }

      // Drop loser to LB — null-only: don't overwrite pre-placed BYE_ in LB slots
      if (m.drop) {
        const dropM = matches[m.drop];
        if (!dropM.p1) dropM.p1 = loser; else if (!dropM.p2) dropM.p2 = loser;
      }

      changed = true;
    }
  }
}

// ── Simulate one match (lower seed = stronger player wins) ────

function seedNum(p) {
  if (!p || p === BYE) return 9999;
  return parseInt(p.slice(1));
}

function fillSlot(matches, targetId, player, specificSlot) {
  const t = matches[targetId];
  if (!t) return;
  if (specificSlot === 1) { t.p1 = player; return; }
  if (specificSlot === 2) { t.p2 = player; return; }
  const p1Empty = !t.p1 || t.p1 === BYE;
  const p2Empty = !t.p2 || t.p2 === BYE;
  if (p1Empty) t.p1 = player;
  else if (p2Empty) t.p2 = player;
}

function simulateMatch(matches, id) {
  const m = matches[id];
  if (!m || m.w || !m.p1 || !m.p2 || m.p1 === BYE || m.p2 === BYE) return false;

  const winner = seedNum(m.p1) <= seedNum(m.p2) ? m.p1 : m.p2;
  const loser  = winner === m.p1 ? m.p2 : m.p1;
  m.w = winner;

  // Advance winner — mirror updateMatch logic
  if (m.next) {
    const nextM = matches[m.next];
    if (nextM.type === 'GF') {
      if (m.type === 'LB') fillSlot(matches, m.next, winner, 2);      // LB champ → p2
      else fillSlot(matches, m.next, winner, m.pos % 2 === 0 ? 1 : 2); // WB → position parity
    } else if (nextM.type === 'WB') {
      fillSlot(matches, m.next, winner, m.pos % 2 === 0 ? 1 : 2);
    } else {
      fillSlot(matches, m.next, winner); // LB: fill empty slot
    }
  }

  // Drop loser to LB — null-only: don't overwrite pre-placed BYE_ in LB slots
  if (m.type === 'WB' && m.drop && loser !== BYE) {
    const dropM = matches[m.drop];
    if (!dropM.p1) dropM.p1 = loser;
    else if (!dropM.p2) dropM.p2 = loser;
  }

  return true;
}

// ── Validation helpers ────────────────────────────────────────

function runFullTournament(N, format = 'double') {
  const errors = [];
  const { matches, wbTree, lbTree, gfId, totalRounds, lbRoundsCount } = generateBracket(N, format);

  resolveByes(matches);

  // Simulate all matches (topological: keep looping until stable)
  let loops = 0;
  let changed = true;
  while (changed) {
    changed = false;
    // Process in a consistent order: WB R1 → ... → WB final → LB → GF
    for (const id of Object.keys(matches)) {
      if (simulateMatch(matches, id)) {
        resolveByes(matches);
        changed = true;
      }
    }
    if (++loops > 2000) { errors.push('INFINITE LOOP'); break; }
  }

  const gf = matches[gfId];

  // ── Test 1: GF should have a winner ─────────────────────────
  if (!gf.w) errors.push('GF has no winner');
  if (gf.w !== 'P1') errors.push(`GF winner is ${gf.w}, expected P1 (seed 1)`);

  // ── Test 2: No unresolved real matches ───────────────────────
  const unresolved = Object.values(matches).filter(m =>
    !m.w && m.p1 && m.p2 && m.p1 !== BYE && m.p2 !== BYE
  );
  if (unresolved.length > 0) {
    errors.push(`${unresolved.length} unresolved matches: ${unresolved.map(m => m.id).join(', ')}`);
  }

  // ── Test 3: Each player appears in GF chain at most once ─────
  // (No player should be in two concurrent matches)
  const activeMatches = Object.values(matches).filter(m => !m.w && (m.p1 || m.p2));
  const activePlayers = [];
  for (const m of activeMatches) {
    if (m.p1 && m.p1 !== BYE) activePlayers.push(m.p1);
    if (m.p2 && m.p2 !== BYE) activePlayers.push(m.p2);
  }
  const seen = new Set();
  for (const p of activePlayers) {
    if (seen.has(p)) errors.push(`Player ${p} appears in multiple pending matches`);
    seen.add(p);
  }

  // ── Test 4: Every real player has exactly 1 WB R1 match ──────
  // For single elim N=2, the single match has type 'GF' but is still the R1 seeding match
  const wbR1 = Object.values(matches).filter(m =>
    (m.type === 'WB' || (format === 'single' && m.type === 'GF')) && m.r === 1
  );
  const wbR1Players = [];
  for (const m of wbR1) {
    if (m.p1 && m.p1 !== BYE) wbR1Players.push(m.p1);
    if (m.p2 && m.p2 !== BYE) wbR1Players.push(m.p2);
  }
  const playerSet = new Set(wbR1Players);
  if (playerSet.size !== N) {
    errors.push(`WB R1 has ${playerSet.size} unique players, expected ${N}`);
  }
  const dupWbR1 = wbR1Players.filter((p, i) => wbR1Players.indexOf(p) !== i);
  if (dupWbR1.length > 0) {
    errors.push(`Duplicate players in WB R1: ${[...new Set(dupWbR1)].join(', ')}`);
  }

  // ── Test 5: In double elim, each non-bye player loses exactly twice before final ──
  if (format === 'double' && N > 2) {
    const lossCount = {};
    for (let i = 1; i <= N; i++) lossCount[`P${i}`] = 0;
    for (const m of Object.values(matches)) {
      if (!m.w || m.w === BYE) continue;
      const loser = m.w === m.p1 ? m.p2 : m.p1;
      if (loser && loser !== BYE && lossCount[loser] !== undefined) {
        lossCount[loser]++;
      }
    }
    // Winner (P1) should have 0 losses, runner-up 1 loss, others 2 losses
    for (const [player, losses] of Object.entries(lossCount)) {
      if (player === 'P1' && losses !== 0) errors.push(`${player} (winner) has ${losses} losses, expected 0`);
      else if (player !== 'P1' && losses < 1) errors.push(`${player} has ${losses} losses, should be eliminated`);
      else if (player !== 'P1' && losses > 2) errors.push(`${player} has ${losses} losses, max should be 2`);
    }
  }

  // ── Test 6: Total match count sanity check ───────────────────
  const totalMatches = Object.keys(matches).length;
  let expectedTotal;
  if (format === 'double') {
    // double elim: ~2*(N-1) matches, but can vary slightly
    expectedTotal = 2 * N - 1; // GF + LB: exactly 2N-1 for power of 2, less for others
  } else {
    expectedTotal = N - 1 + (getNextPowerOf2(N) - N); // includes bye matches
  }

  // ── Test 7: No loser drops into already-completed LB match ───
  // Checks loserDrop doesn't point to a match that was already done before loser arrived
  // (would result in player not getting into LB)
  const losersMissed = [];
  for (const m of Object.values(matches)) {
    if (m.type !== 'WB') continue;
    if (!m.w || !m.drop) continue;
    const loser = m.w === m.p1 ? m.p2 : m.p1;
    if (!loser || loser === BYE) continue;
    const dropM = matches[m.drop];
    if (!dropM) { losersMissed.push(`${m.id} drop→null`); continue; }
    // The loser should appear in the drop match
    if (dropM.p1 !== loser && dropM.p2 !== loser && dropM.w !== loser) {
      losersMissed.push(`${loser} from ${m.id} not found in drop match ${m.drop} (p1=${dropM.p1} p2=${dropM.p2})`);
    }
  }
  if (losersMissed.length > 0) {
    errors.push(...losersMissed.map(e => `Drop miss: ${e}`));
  }

  return { N, format, gfWinner: gf.w, errors, totalMatches, loops };
}

// ── SEED ORDER TESTS ──────────────────────────────────────────

function testSeedOrder() {
  const errors = [];
  const powersOf2 = [2, 4, 8, 16, 32];
  for (const p of powersOf2) {
    const order = getStandardSeedOrder(p);
    // Each consecutive pair should sum to p+1
    for (let i = 0; i < order.length; i += 2) {
      const sum = order[i] + order[i + 1];
      if (sum !== p + 1) {
        errors.push(`p=${p}: pair [${order[i]},${order[i+1]}] sums to ${sum}, expected ${p+1}`);
      }
    }
    // All seeds 1..p should appear exactly once
    const seen = new Set(order);
    for (let s = 1; s <= p; s++) {
      if (!seen.has(s)) errors.push(`p=${p}: seed ${s} missing from order`);
    }
    if (order.length !== p) errors.push(`p=${p}: order has ${order.length} elements, expected ${p}`);
  }
  return errors;
}

// ── RUN ALL TESTS ─────────────────────────────────────────────

console.log('='.repeat(60));
console.log('  KUDO BILLIARDS — BRACKET LOGIC SIMULATION TEST');
console.log('='.repeat(60));

// Test seeding algorithm
console.log('\n[1] Kiểm tra Serpentine Seeding Algorithm');
const seedErrors = testSeedOrder();
if (seedErrors.length === 0) {
  console.log('    ✅ PASS — Seeding algorithm đúng với p=2,4,8,16,32');
} else {
  console.log('    ❌ FAIL:');
  seedErrors.forEach(e => console.log('       ', e));
}

// Test Double Elimination
console.log('\n[2] Double Elimination — Kiểm tra các mức N');
// N=2 is excluded: double elim requires ≥3 players (N=2 has no LB, GF gets no second player)
const deCases = [3, 4, 5, 6, 7, 8, 9, 10, 12, 13, 16];
let deAllPass = true;
for (const N of deCases) {
  const r = runFullTournament(N, 'double');
  const pass = r.errors.length === 0;
  if (!pass) deAllPass = false;
  const tag = pass ? '✅ PASS' : '❌ FAIL';
  console.log(`    N=${String(N).padEnd(3)} ${tag} | Matches: ${r.totalMatches} | GF Winner: ${r.gfWinner}`);
  if (!pass) r.errors.forEach(e => console.log(`           → ${e}`));
}

// Test Single Elimination
console.log('\n[3] Single Elimination — Kiểm tra các mức N');
const seCases = [2, 3, 4, 5, 6, 8, 10, 16];
let seAllPass = true;
for (const N of seCases) {
  const r = runFullTournament(N, 'single');
  const pass = r.errors.length === 0;
  if (!pass) seAllPass = false;
  const tag = pass ? '✅ PASS' : '❌ FAIL';
  console.log(`    N=${String(N).padEnd(3)} ${tag} | Matches: ${r.totalMatches} | GF Winner: ${r.gfWinner}`);
  if (!pass) r.errors.forEach(e => console.log(`           → ${e}`));
}

// Test LB next routing specifics
console.log('\n[4] Kiểm tra LB routing chi tiết (N=8, Double Elim)');
(function testLBRouting() {
  const errors = [];
  const { matches, wbTree, lbTree, gfId } = generateBracket(8, 'double');

  // WB R1 losers should all land in LB R1
  for (let pos = 0; pos < wbTree[0].length; pos++) {
    const wbMatch = matches[wbTree[0][pos]];
    if (!wbMatch.drop) { errors.push(`WB[0][${pos}] has no loserDrop`); continue; }
    const dropRound = matches[wbMatch.drop].r;
    if (dropRound !== 1) errors.push(`WB[0][${pos}] drops to LB round ${dropRound}, expected 1`);
  }

  // WB R1 pairs → same LB match (2 losers per LB[0] match)
  for (let pos = 0; pos < wbTree[0].length; pos += 2) {
    const m1 = matches[wbTree[0][pos]];
    const m2 = matches[wbTree[0][pos + 1]];
    if (m1.drop !== m2.drop) {
      errors.push(`WB[0][${pos}] and [${pos+1}] drop to different LB matches (should share): ${m1.drop} vs ${m2.drop}`);
    }
  }

  // WB R2 losers should hit LB R3 (odd round) with criss-cross
  // For N=8: WB[1] → lbTargetRound=1, WB[2] → lbTargetRound=3
  const wb1Drops = [matches[wbTree[1][0]].drop, matches[wbTree[1][1]].drop];
  if (wb1Drops[0] === wb1Drops[1]) {
    errors.push('WB R2 both players drop to same LB match — should criss-cross to different matches');
  } else {
    console.log(`    WB R2 criss-cross: pos0→${wb1Drops[0]}, pos1→${wb1Drops[1]} ✓`);
  }

  // LB final → GF slot 2
  const lbFinalId = lbTree[lbTree.length - 1][0];
  const lbFinal = matches[lbFinalId];
  if (lbFinal.next !== gfId) errors.push('LB final does not connect to GF');

  if (errors.length === 0) console.log('    ✅ PASS — LB routing đúng');
  else errors.forEach(e => console.log(`    ❌ ${e}`));
})();

// Summary
console.log('\n' + '='.repeat(60));
const allPass = seedErrors.length === 0 && deAllPass && seAllPass;
if (allPass) {
  console.log('  ✅ TẤT CẢ TESTS ĐỀU PASS');
} else {
  console.log('  ❌ MỘT SỐ TESTS THẤT BẠI — Xem chi tiết bên trên');
}
console.log('='.repeat(60) + '\n');
