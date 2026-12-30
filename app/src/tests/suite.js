import { PLAYABLE_GAMES, chooseBotDecision } from '../core/registry.js';
import { makePlayerMeta } from '../core/types.js';
import { createRng } from '../core/rng.js';

export function runAllTests(onProgress = null) {
  const results = [];
  const gameIds = Object.keys(PLAYABLE_GAMES);

  // 1. Determinism & Termination Soak Tests across ALL 45 games!
  for (const gid of gameIds) {
    const entry = PLAYABLE_GAMES[gid];
    const mod = entry.module;
    const count = Math.max(mod.minPlayers, 2);
    const tiers = ['impossible', 'hard', 'medium', 'easy'];
    const players = Array.from({ length: count }, (_, i) =>
      makePlayerMeta(i, `Bot ${i + 1}`, true, tiers[i % tiers.length])
    );

    let passed = true;
    let detail = '';
    try {
      const s1 = runSingleBotMatch(gid, players, 12345);
      const s2 = runSingleBotMatch(gid, players, 12345);
      if (!s1.terminal) {
        passed = false;
        detail = `Did not terminate within turn cap (${s1.turns} turns)`;
      } else if (JSON.stringify(s1.results) !== JSON.stringify(s2.results)) {
        passed = false;
        detail = 'Non-deterministic results for identical seed';
      } else {
        detail = `Terminated cleanly in ${s1.turns} turns; deterministic replay verified.`;
      }
    } catch (err) {
      passed = false;
      detail = err.stack || err.message;
    }
    results.push({ name: `Soak & Determinism: ${mod.name}`, passed, detail });
    if (onProgress) onProgress(results.length);
  }

  // 2. Hidden-Information Leak Tests
  const p2 = [makePlayerMeta(0, 'P1', false), makePlayerMeta(1, 'P2', true)];

  // Hexagon: digits visible in memorize, STRICTLY null in answering!
  {
    let hs = PLAYABLE_GAMES.hexagon.module.createInitialState(p2, 202);
    const vMem = PLAYABLE_GAMES.hexagon.module.getPlayerView(hs, 'p1');
    hs = PLAYABLE_GAMES.hexagon.module.applyAction(hs, 'p1', { type: 'FINISH_MEMORIZE' }).nextState;
    hs = PLAYABLE_GAMES.hexagon.module.applyAction(hs, 'p2', { type: 'FINISH_MEMORIZE' }).nextState;
    const vAns = PLAYABLE_GAMES.hexagon.module.getPlayerView(hs, 'p1');
    const ok = Array.isArray(vMem.digits) && vAns.subPhase === 'answering' && vAns.digits === null;
    results.push({ name: 'Leak Test: Hexagon Masking', passed: ok, detail: ok ? 'Digits visible in memorize, strictly null during answering.' : 'HEXAGON LEAK!' });
  }

  // Same Picture Hunt: unflipped tiles strictly null!
  {
    const sp = PLAYABLE_GAMES.same_picture_number_hunt.module.createInitialState(p2, 202);
    const vSp = PLAYABLE_GAMES.same_picture_number_hunt.module.getPlayerView(sp, 'p1');
    const ok = vSp.visibleTiles.every((x) => x === null) && !('grid' in vSp);
    results.push({ name: 'Leak Test: Same Picture Hunt', passed: ok, detail: ok ? 'All 16 unflipped panels strictly null.' : 'LEAK!' });
  }

  // Black and White
  {
    const s = PLAYABLE_GAMES.black_and_white.module.createInitialState(p2, 101);
    const v = PLAYABLE_GAMES.black_and_white.module.getPlayerView(s, 'p1');
    const ok = !('hands' in v) && Array.isArray(v.myHand) && v.tileCounts.p2.total === 9;
    results.push({ name: 'Leak Test: Black and White', passed: ok, detail: ok ? 'Opponent hand stripped.' : 'LEAK!' });
  }

  // Indian Poker
  {
    const s = PLAYABLE_GAMES.indian_poker.module.createInitialState(p2, 101);
    const v = PLAYABLE_GAMES.indian_poker.module.getPlayerView(s, 'p1');
    const ok = v.visibleCards.p1 === null && typeof v.visibleCards.p2 === 'number' && !('deck' in v);
    results.push({ name: 'Leak Test: Indian Poker', passed: ok, detail: ok ? 'Own forehead card & deck stripped.' : 'LEAK!' });
  }

  // Memory Maze
  {
    const s = PLAYABLE_GAMES.memory_maze.module.createInitialState(p2, 101);
    const v = PLAYABLE_GAMES.memory_maze.module.getPlayerView(s, 'p1');
    const ok = v.walls === null;
    results.push({ name: 'Leak Test: Memory Maze', passed: ok, detail: ok ? '32 hidden walls stripped.' : 'LEAK!' });
  }

  // Open, Pass: no future deck X-ray & opponent expressions masked during play
  {
    const p7 = Array.from({ length: 7 }, (_, i) => makePlayerMeta(i, `P${i + 1}`, i > 0));
    const s = PLAYABLE_GAMES.open_pass.module.createInitialState(p7, 303);
    const v = PLAYABLE_GAMES.open_pass.module.getPlayerView(s, 'p1');
    const ok = !('myDeckBackQueue' in v) && v.scores.p2 === '?' && v.slots.p2.length === 0;
    results.push({ name: 'Leak Test: Open, Pass Booth Privacy', passed: ok, detail: ok ? 'Future deck order & rival booths sealed.' : 'LEAK!' });
  }

  // Zombie Game & Stormy Stock Market: rival live points/holdings masked
  {
    const p7 = Array.from({ length: 7 }, (_, i) => makePlayerMeta(i, `P${i + 1}`, i > 0));
    const zs = PLAYABLE_GAMES.zombie_game.module.createInitialState(p7, 404);
    const zv = PLAYABLE_GAMES.zombie_game.module.getPlayerView(zs, 'p1');
    const ss = PLAYABLE_GAMES.stormy_stock_market.module.createInitialState(p7, 404);
    const sv = PLAYABLE_GAMES.stormy_stock_market.module.getPlayerView(ss, 'p1');
    const ok = zv.scores.p2 === '?' && sv.scores.p2 === '?';
    results.push({ name: 'Leak Test: Zombie & Stock Market Live Scores', passed: ok, detail: ok ? 'Opponent live touch points & net worth masked.' : 'LEAK!' });
  }

  // Formula Game & Chain Auction: rival hands/secret starter masked
  {
    const p4 = Array.from({ length: 4 }, (_, i) => makePlayerMeta(i, `P${i + 1}`, i > 0));
    const fs = PLAYABLE_GAMES.formula_game.module.createInitialState(p4, 505);
    const fv = PLAYABLE_GAMES.formula_game.module.getPlayerView(fs, 'p1');
    const cs = PLAYABLE_GAMES.chain_auction.module.createInitialState(p4, 505);
    const cv = PLAYABLE_GAMES.chain_auction.module.getPlayerView(cs, 'p1');
    const ok = fv.nums.p2 === null && fv.ops.p2 === null && String(cv.scores.p2).includes('?');
    results.push({ name: 'Leak Test: Formula & Chain Auction Hands', passed: ok, detail: ok ? 'Opponent drawn envelopes & secret starter masked.' : 'LEAK!' });
  }

  return results;
}

export function runSingleBotMatch(gameId, players, seed, timing = null) {
  const entry = PLAYABLE_GAMES[gameId];
  const mod = entry.module;
  const rng = createRng(seed ^ 0xABCDEF);
  let state = mod.createInitialState(players, seed);
  let turns = 0;

  while (!mod.isTerminal(state) && turns < 400) {
    const pid = state.turnPlayerId;
    const pl = players.find((p) => p.id === pid);
    const view = mod.getPlayerView(state, pid);
    const legal = mod.getLegalActions(state, pid);
    if (legal.length === 0) break;
    const tier = pl.difficulty || 'medium';
    const t0 = timing ? performance.now() : 0;
    const decision = chooseBotDecision(gameId, view, legal, rng, tier);
    if (timing) {
      const dt = performance.now() - t0;
      const rec = timing[tier] || (timing[tier] = { n: 0, total: 0, max: 0 });
      rec.n++; rec.total += dt; rec.max = Math.max(rec.max, dt);
    }
    state = mod.applyAction(state, pid, decision.action).nextState;
    turns++;
  }

  return {
    terminal: mod.isTerminal(state),
    turns,
    results: mod.getResults(state),
  };
}

/**
 * Mirror-seeded duplicate benchmark for a pair (tA, tB).
 * - Consecutive matches (2k, 2k+1) share the EXACT SAME seed (`5000 + (k + seedOffset) * 97`) with `tA` and `tB` seat assignments swapped,
 *   canceling out card-draw, starting-seat, and hidden-role luck!
 * - For multiplayer games (minPlayers > 2), half the table seats are assigned `tA` and half `tB` (swapped on odd `i`),
 *   comparing mean per-seat score of `tA` vs `tB`.
 */
export function runPairBenchmark(gameId, tA, tB, matches, seedOffset = 0) {
  const mod = PLAYABLE_GAMES[gameId].module;
  const nPlayers = Math.max(2, mod.minPlayers);
  const timing = {};
  let w1 = 0, w2 = 0, draws = 0, unfinished = 0;

  for (let i = 0; i < matches; i++) {
    const swap = i % 2 === 1;
    const pairIdx = Math.floor(i / 2);
    const seed = 5000 + (pairIdx + seedOffset) * 97;

    const players = Array.from({ length: nPlayers }, (_, seat) => {
      const isGroupA = (seat % 2 === 0) ? !swap : swap;
      const tier = isGroupA ? tA : tB;
      return makePlayerMeta(seat, `${tier[0].toUpperCase()}${seat}`, true, tier);
    });

    const out = runSingleBotMatch(gameId, players, seed, timing);
    if (!out.results) { unfinished++; continue; }

    let sumA = 0, cntA = 0, sumB = 0, cntB = 0;
    for (let seat = 0; seat < nPlayers; seat++) {
      const pid = players[seat].id;
      const isGroupA = (seat % 2 === 0) ? !swap : swap;
      const rawScore = typeof out.results.scores?.[pid] === 'number'
        ? out.results.scores[pid]
        : (out.results.winners.includes(pid) ? 1 : 0);
      if (isGroupA) { sumA += rawScore; cntA++; }
      else { sumB += rawScore; cntB++; }
    }
    const meanA = sumA / Math.max(1, cntA);
    const meanB = sumB / Math.max(1, cntB);
    if (Math.abs(meanA - meanB) < 1e-9) draws++;
    else if (meanA > meanB) w1++;
    else w2++;
  }

  const timingSummary = {};
  for (const [t, r] of Object.entries(timing)) {
    timingSummary[t] = { avgMs: Number((r.total / Math.max(1, r.n)).toFixed(2)), maxMs: Number(r.max.toFixed(1)), decisions: r.n };
  }
  return { gameId, tA, tB, matches, w1, w2, draws, unfinished, scoreA: (w1 + 0.5 * draws) / Math.max(1, matches - unfinished), timing: timingSummary };
}

export function runDifficultyBenchmark(gameId, matchesPerPair = 16) {
  const pairs = [
    ['medium', 'easy'],
    ['hard', 'medium'],
    ['impossible', 'hard'],
    ['impossible', 'easy'],
  ];
  const summary = [];
  for (const [t1, t2] of pairs) {
    const r = runPairBenchmark(gameId, t1, t2, matchesPerPair, 0);
    summary.push({
      matchup: `${t1.toUpperCase()} vs ${t2.toUpperCase()}`,
      winsA: r.w1,
      winsB: r.w2,
      draws: r.draws,
      unfinished: r.unfinished,
      winRateA: `${Math.round(r.scoreA * 100)}%`,
    });
  }
  return summary;
}
