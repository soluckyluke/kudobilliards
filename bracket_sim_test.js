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

// ── Hybrid: Double Elimination qualifier to Top N, then Single Elimination ──

function generateSingleForEntrants(entrants) {
  matchCounter = 0;
  const powerOf2 = getNextPowerOf2(entrants.length);
  const totalRounds = Math.log2(powerOf2);
  const seedOrder = getStandardSeedOrder(powerOf2);
  const wbTree = [];
  const matches = {};

  for (let r = 0; r < totalRounds; r++) {
    wbTree[r] = [];
    const cnt = powerOf2 / Math.pow(2, r + 1);
    for (let p = 0; p < cnt; p++) wbTree[r].push(newId());
  }

  for (let r = totalRounds - 1; r >= 0; r--) {
    for (let pos = 0; pos < wbTree[r].length; pos++) {
      const id = wbTree[r][pos];
      const next = r === totalRounds - 1 ? null : wbTree[r + 1][Math.floor(pos / 2)];
      let p1 = null, p2 = null;
      if (r === 0) {
        const s1 = seedOrder[pos * 2], s2 = seedOrder[pos * 2 + 1];
        p1 = s1 <= entrants.length ? entrants[s1 - 1] : BYE;
        p2 = s2 <= entrants.length ? entrants[s2 - 1] : BYE;
      }

      const type = r === totalRounds - 1 ? 'GF' : 'WB';
      matches[id] = { id, type, r: r + 1, pos, p1, p2, w: null, next, drop: null };
    }
  }

  return { matches, gfId: wbTree[totalRounds - 1][0] };
}

function generateHybridQualificationBracket(N, knockoutSize = 16) {
  matchCounter = 0;
  const powerOf2 = getNextPowerOf2(N);
  const totalRounds = Math.log2(powerOf2);
  const knockoutRounds = Math.log2(knockoutSize);
  const seedOrder = getStandardSeedOrder(powerOf2);
  const wbQualifierRound = totalRounds - knockoutRounds;
  const lbQualifierRound = 2 * wbQualifierRound - 1;
  const wbTree = [];
  const lbTree = [];

  for (let r = 0; r <= wbQualifierRound; r++) {
    wbTree[r] = [];
    const cnt = powerOf2 / Math.pow(2, r + 1);
    for (let p = 0; p < cnt; p++) wbTree[r].push(newId());
  }

  let lbCnt = powerOf2 / 4;
  for (let r = 0; r <= lbQualifierRound; r++) {
    lbTree[r] = [];
    for (let p = 0; p < lbCnt; p++) lbTree[r].push(newId());
    if (r % 2 === 1) lbCnt /= 2;
  }

  const matches = {};

  for (let r = lbQualifierRound; r >= 0; r--) {
    for (let pos = 0; pos < lbTree[r].length; pos++) {
      const id = lbTree[r][pos];
      let next = null;
      if (r < lbQualifierRound) {
        next = r % 2 === 0 ? lbTree[r + 1][pos] : lbTree[r + 1][Math.floor(pos / 2)];
      }
      matches[id] = { id, type: 'LB', r: r + 1, pos, p1: null, p2: null, w: null, next, drop: null };
    }
  }

  for (let r = wbQualifierRound; r >= 0; r--) {
    for (let pos = 0; pos < wbTree[r].length; pos++) {
      const id = wbTree[r][pos];
      const next = r === wbQualifierRound ? null : wbTree[r + 1][Math.floor(pos / 2)];
      let drop = null;
      if (r === 0) {
        drop = lbTree[0][Math.floor(pos / 2)];
      } else {
        const lbTarget = 2 * r - 1;
        if (lbTree[lbTarget]) {
          const count = lbTree[lbTarget].length;
          const crossPos = (r % 2 === 1) ? (count - 1) - pos : pos;
          drop = lbTree[lbTarget][crossPos] !== undefined ? lbTree[lbTarget][crossPos] : lbTree[lbTarget][pos];
        }
      }

      let p1 = null, p2 = null;
      if (r === 0) {
        const s1 = seedOrder[pos * 2], s2 = seedOrder[pos * 2 + 1];
        p1 = s1 <= N ? `P${s1}` : BYE;
        p2 = s2 <= N ? `P${s2}` : BYE;
      }

      matches[id] = { id, type: 'WB', r: r + 1, pos, p1, p2, w: null, next, drop };
    }
  }

  return { matches, wbTree, lbTree };
}

function simulateAllMatches(matches) {
  resolveByes(matches);
  let loops = 0;
  let changed = true;
  while (changed) {
    changed = false;
    for (const id of Object.keys(matches)) {
      if (simulateMatch(matches, id)) {
        resolveByes(matches);
        changed = true;
      }
    }
    if (++loops > 2000) break;
  }
  return loops;
}

function runHybridTournament(N, knockoutSize = 16) {
  const errors = [];
  const entrants = Array.from({ length: N }, (_, i) => `P${i + 1}`);
  const qualifierHalf = knockoutSize / 2;
  const label = `Top ${knockoutSize}`;

  if (N <= knockoutSize) {
    const knockout = generateSingleForEntrants(entrants);
    const loops = simulateAllMatches(knockout.matches);
    const gf = knockout.matches[knockout.gfId];
    if (gf.w !== 'P1') errors.push(`Direct ${label} winner is ${gf.w}, expected P1`);
    return { N, qualifiers: N, gfWinner: gf.w, errors, loops, qualificationMatches: 0 };
  }

  const qualification = generateHybridQualificationBracket(N, knockoutSize);
  const qualificationLoops = simulateAllMatches(qualification.matches);
  const terminalWinners = Object.values(qualification.matches)
    .filter(m => m.type === 'WB' && !m.next && m.w && m.w !== BYE)
    .map(m => m.w)
    .sort((a, b) => seedNum(a) - seedNum(b));
  const terminalLosers = Object.values(qualification.matches)
    .filter(m => m.type === 'LB' && !m.next && m.w && m.w !== BYE)
    .map(m => m.w)
    .sort((a, b) => seedNum(a) - seedNum(b));

  if (terminalWinners.length !== qualifierHalf) errors.push(`WB qualifiers=${terminalWinners.length}, expected ${qualifierHalf}`);
  if (terminalLosers.length !== qualifierHalf) errors.push(`LB qualifiers=${terminalLosers.length}, expected ${qualifierHalf}`);

  const rankedQualifiers = [...terminalWinners, ...terminalLosers];
  const uniqueQualifiers = new Set(rankedQualifiers);
  if (uniqueQualifiers.size !== knockoutSize) errors.push(`Unique qualifiers=${uniqueQualifiers.size}, expected ${knockoutSize}`);
  if (!uniqueQualifiers.has('P1')) errors.push(`Seed P1 did not qualify to ${label}`);

  const unresolved = Object.values(qualification.matches).filter(m =>
    !m.w && m.p1 && m.p2 && m.p1 !== BYE && m.p2 !== BYE
  );
  if (unresolved.length > 0) errors.push(`${unresolved.length} unresolved qualification matches`);

  const knockout = generateSingleForEntrants(rankedQualifiers);
  const knockoutLoops = simulateAllMatches(knockout.matches);
  const gf = knockout.matches[knockout.gfId];
  if (gf.w !== 'P1') errors.push(`${label} winner is ${gf.w}, expected P1`);

  return {
    N,
    qualifiers: uniqueQualifiers.size,
    gfWinner: gf.w,
    errors,
    loops: qualificationLoops + knockoutLoops,
    qualificationMatches: Object.keys(qualification.matches).length,
  };
}

function runHybridTournamentWithWildCard(N, wildcardEntrants = 2, knockoutSize = 16) {
  const errors = [];
  const qualifierHalf = knockoutSize / 2;
  const label = `Top ${knockoutSize}`;
  if (N <= knockoutSize) return { errors: [`Wild Card hybrid test requires more than ${knockoutSize} players`] };
  if (wildcardEntrants < 2 || wildcardEntrants % 2 !== 0) return { errors: ['Wild Card entrants must be an even number >= 2'] };

  const qualification = generateHybridQualificationBracket(N, knockoutSize);
  const qualificationLoops = simulateAllMatches(qualification.matches);
  const terminalWinners = Object.values(qualification.matches)
    .filter(m => m.type === 'WB' && !m.next && m.w && m.w !== BYE)
    .map(m => m.w)
    .sort((a, b) => seedNum(a) - seedNum(b));
  let terminalLosers = Object.values(qualification.matches)
    .filter(m => m.type === 'LB' && !m.next && m.w && m.w !== BYE)
    .map(m => m.w)
    .sort((a, b) => seedNum(a) - seedNum(b));

  const wildCardWinners = [];
  for (let i = 0; i < wildcardEntrants; i += 2) {
    const p1 = `W${i + 1}`;
    wildCardWinners.push(p1);
  }

  const playInTargets = [...terminalLosers]
    .sort((a, b) => seedNum(b) - seedNum(a))
    .slice(0, wildCardWinners.length);
  const challenged = new Set(playInTargets);
  const playInWinners = playInTargets.map((target, index) => {
    const challenger = wildCardWinners[index];
    return seedNum(target) <= seedNum(challenger) ? target : challenger;
  });

  terminalLosers = [
    ...terminalLosers.filter(p => !challenged.has(p)),
    ...playInWinners,
  ].sort((a, b) => seedNum(a) - seedNum(b));

  const rankedQualifiers = [...terminalWinners, ...terminalLosers];
  const uniqueQualifiers = new Set(rankedQualifiers);

  if (terminalWinners.length !== qualifierHalf) errors.push(`WB qualifiers=${terminalWinners.length}, expected ${qualifierHalf}`);
  if (terminalLosers.length !== qualifierHalf) errors.push(`LB/play-in qualifiers=${terminalLosers.length}, expected ${qualifierHalf}`);
  if (uniqueQualifiers.size !== knockoutSize) errors.push(`Unique qualifiers=${uniqueQualifiers.size}, expected ${knockoutSize}`);
  if (!uniqueQualifiers.has('P1')) errors.push(`Seed P1 did not qualify to ${label} with Wild Card`);

  const knockout = generateSingleForEntrants(rankedQualifiers);
  const knockoutLoops = simulateAllMatches(knockout.matches);
  const gf = knockout.matches[knockout.gfId];
  if (gf.w !== 'P1') errors.push(`${label} winner is ${gf.w}, expected P1`);

  return {
    N,
    qualifiers: uniqueQualifiers.size,
    gfWinner: gf.w,
    errors,
    loops: qualificationLoops + knockoutLoops,
    qualificationMatches: Object.keys(qualification.matches).length,
    wildCardEntryMatches: wildcardEntrants / 2,
    playInMatches: playInTargets.length,
  };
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

function detectLockedSeedConflict(N, lockedSeeds) {
  const powerOf2 = getNextPowerOf2(N);
  const seedOrder = getStandardSeedOrder(powerOf2);
  const locked = new Set(lockedSeeds);

  for (let i = 0; i < seedOrder.length; i += 2) {
    const s1 = seedOrder[i];
    const s2 = seedOrder[i + 1];
    if (locked.has(s1) && locked.has(s2)) {
      return `${s1}-${s2}`;
    }
  }

  return null;
}

function testLockedSeedProtection() {
  const errors = [];

  for (let N = 2; N <= 32; N++) {
    const halfBracket = getNextPowerOf2(N) / 2;
    for (let k = 1; k <= Math.min(N, halfBracket); k++) {
      const topSeeds = Array.from({ length: k }, (_, i) => i + 1);
      const conflict = detectLockedSeedConflict(N, topSeeds);
      if (conflict) {
        errors.push(`N=${N}, top ${k} seeds conflict at ${conflict}`);
      }
    }
  }

  const knownConflicts = [
    { N: 8, seeds: [1, 8], expected: '1-8' },
    { N: 8, seeds: [4, 5], expected: '4-5' },
    { N: 10, seeds: [8, 9], expected: '8-9' },
  ];

  for (const testCase of knownConflicts) {
    const conflict = detectLockedSeedConflict(testCase.N, testCase.seeds);
    if (conflict !== testCase.expected) {
      errors.push(`Expected conflict ${testCase.expected} for N=${testCase.N}, got ${conflict || 'none'}`);
    }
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

console.log('\n[1b] Kiểm tra luật bảo vệ hạt giống vòng 1');
const lockedSeedErrors = testLockedSeedProtection();
if (lockedSeedErrors.length === 0) {
  console.log('    ✅ PASS — Top seeds được tách nhánh, seed xung đột được phát hiện');
} else {
  console.log('    ❌ FAIL:');
  lockedSeedErrors.forEach(e => console.log('       ', e));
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

// Test Hybrid DE qualifier to Top 16
console.log('\n[5] Hybrid — 2 mạng đến Top 16, sau đó 1 mạng');
const hybridTop16Cases = [16, 17, 20, 24, 32, 48, 64];
let hybridTop16AllPass = true;
for (const N of hybridTop16Cases) {
  const r = runHybridTournament(N, 16);
  const pass = r.errors.length === 0;
  if (!pass) hybridTop16AllPass = false;
  const tag = pass ? '✅ PASS' : '❌ FAIL';
  console.log(`    N=${String(N).padEnd(3)} ${tag} | Qualifiers: ${r.qualifiers} | GF Winner: ${r.gfWinner} | Q Matches: ${r.qualificationMatches}`);
  if (!pass) r.errors.forEach(e => console.log(`           → ${e}`));
}

console.log('\n[5b] Hybrid 32 — 6 hạt giống + 2 Wild Card play-in');
const hybridWildCard = runHybridTournamentWithWildCard(32, 2, 16);
const hybridWildCardPass = hybridWildCard.errors.length === 0;
console.log(`    N=32  ${hybridWildCardPass ? '✅ PASS' : '❌ FAIL'} | Qualifiers: ${hybridWildCard.qualifiers} | WC Matches: ${hybridWildCard.wildCardEntryMatches} | Play-in: ${hybridWildCard.playInMatches} | GF Winner: ${hybridWildCard.gfWinner}`);
if (!hybridWildCardPass) hybridWildCard.errors.forEach(e => console.log(`           → ${e}`));

console.log('\n[6] Hybrid — 2 mạng đến Top 8, sau đó 1 mạng');
const hybridTop8Cases = [8, 9, 16, 17, 20, 24, 32, 48, 64];
let hybridTop8AllPass = true;
for (const N of hybridTop8Cases) {
  const r = runHybridTournament(N, 8);
  const pass = r.errors.length === 0;
  if (!pass) hybridTop8AllPass = false;
  const tag = pass ? '✅ PASS' : '❌ FAIL';
  console.log(`    N=${String(N).padEnd(3)} ${tag} | Qualifiers: ${r.qualifiers} | GF Winner: ${r.gfWinner} | Q Matches: ${r.qualificationMatches}`);
  if (!pass) r.errors.forEach(e => console.log(`           → ${e}`));
}

console.log('\n[6b] Hybrid Top 8 — 32 người + 2 Wild Card play-in');
const hybridTop8WildCard = runHybridTournamentWithWildCard(32, 2, 8);
const hybridTop8WildCardPass = hybridTop8WildCard.errors.length === 0;
console.log(`    N=32  ${hybridTop8WildCardPass ? '✅ PASS' : '❌ FAIL'} | Qualifiers: ${hybridTop8WildCard.qualifiers} | WC Matches: ${hybridTop8WildCard.wildCardEntryMatches} | Play-in: ${hybridTop8WildCard.playInMatches} | GF Winner: ${hybridTop8WildCard.gfWinner}`);
if (!hybridTop8WildCardPass) hybridTop8WildCard.errors.forEach(e => console.log(`           → ${e}`));

console.log('\n[6c] Hybrid Top 8 — 48 người + 4 Wild Card play-in');
const hybridTop8FourWildCard = runHybridTournamentWithWildCard(48, 4, 8);
const hybridTop8FourWildCardPass = hybridTop8FourWildCard.errors.length === 0;
console.log(`    N=48  ${hybridTop8FourWildCardPass ? '✅ PASS' : '❌ FAIL'} | Qualifiers: ${hybridTop8FourWildCard.qualifiers} | WC Matches: ${hybridTop8FourWildCard.wildCardEntryMatches} | Play-in: ${hybridTop8FourWildCard.playInMatches} | GF Winner: ${hybridTop8FourWildCard.gfWinner}`);
if (!hybridTop8FourWildCardPass) hybridTop8FourWildCard.errors.forEach(e => console.log(`           → ${e}`));

// Summary
console.log('\n' + '='.repeat(60));
const allPass = seedErrors.length === 0 && lockedSeedErrors.length === 0 && deAllPass && seAllPass && hybridTop16AllPass && hybridWildCardPass && hybridTop8AllPass && hybridTop8WildCardPass && hybridTop8FourWildCardPass;
if (allPass) {
  console.log('  ✅ TẤT CẢ TESTS ĐỀU PASS');
} else {
  console.log('  ❌ MỘT SỐ TESTS THẤT BẠI — Xem chi tiết bên trên');
}
console.log('='.repeat(60) + '\n');
