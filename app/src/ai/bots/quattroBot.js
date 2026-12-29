import { chooseEasyRandom, makeDecision, PERFECTION_MODES } from '../framework.js';
import { quattroScore, isQuattro } from '../../games/quattro.js';
import { shuffleWithRng } from '../../core/rng.js';

function heuristicHandVal(hand) {
  const colors = new Set(hand.map((c) => c.color)).size;
  const numbers = new Set(hand.map((c) => c.num)).size;
  const sum = hand.reduce((s, c) => s + c.num, 0);
  return (colors === 4 && numbers === 4 ? 240 : colors * 30 + numbers * 12) + sum;
}

function evalTerminal(hMe, hOpp, isFinalLeaf) {
  const sMe = isFinalLeaf ? quattroScore(hMe) : (isQuattro(hMe) ? quattroScore(hMe) + 180 : heuristicHandVal(hMe) * 0.5);
  const sOpp = isFinalLeaf ? quattroScore(hOpp) : (isQuattro(hOpp) ? quattroScore(hOpp) + 180 : heuristicHandVal(hOpp) * 0.5);
  if (isFinalLeaf) {
    // Win probability + score margin!
    const winBonus = sMe > sOpp ? 120 : sMe < sOpp ? -120 : 0;
    return winBonus + (sMe - sOpp);
  }
  return sMe - sOpp;
}

function abQuattro(hMe, hOpp, pool, plies, exactTerminal, isMyTurn, alpha, beta) {
  if (plies <= 0) return evalTerminal(hMe, hOpp, exactTerminal);

  if (isMyTurn) {
    let best = abQuattro(hMe, hOpp, pool, plies - 1, exactTerminal, false, alpha, beta);
    if (best > alpha) alpha = best;
    if (alpha >= beta) return best;

    for (let hi = 0; hi < 4; hi++) {
      for (let pi = 0; pi < pool.length; pi++) {
        const nh = hMe.slice();
        const np = pool.slice();
        nh[hi] = pool[pi];
        np[pi] = hMe[hi];
        const val = abQuattro(nh, hOpp, np, plies - 1, exactTerminal, false, alpha, beta);
        if (val > best) best = val;
        if (best > alpha) alpha = best;
        if (alpha >= beta) return best;
      }
    }
    return best;
  } else {
    let worst = abQuattro(hMe, hOpp, pool, plies - 1, exactTerminal, true, alpha, beta);
    if (worst < beta) beta = worst;
    if (alpha >= beta) return worst;

    for (let hi = 0; hi < hOpp.length; hi++) {
      for (let pi = 0; pi < pool.length; pi++) {
        const nh = hOpp.slice();
        const np = pool.slice();
        nh[hi] = pool[pi];
        np[pi] = hOpp[hi];
        const val = abQuattro(hMe, nh, np, plies - 1, exactTerminal, true, alpha, beta);
        if (val < worst) worst = val;
        if (worst < beta) beta = worst;
        if (alpha >= beta) return worst;
      }
    }
    return worst;
  }
}

export function chooseQuattroAction(view, legalActions, rng, difficulty) {
  if (difficulty === 'easy') return chooseEasyRandom(legalActions, rng, 'Quattro');

  const myId = view.viewerId;
  const oppId = view.players.find((p) => p.id !== myId)?.id;
  const myHand = view.visibleHands[myId];

  // MEDIUM: Myopic number-chaser (overweights raw card sum vs 4-color completion, 0 pool-denial lookahead)
  if (difficulty === 'medium') {
    const mediumVal = (h) => new Set(h.map((c) => c.color)).size * 12 + new Set(h.map((c) => c.num)).size * 8 + h.reduce((s, c) => s + c.num, 0) * 2.5;
    let bestAct = { type: 'KEEP' };
    let bestVal = mediumVal(myHand) + 4; // slight inertia bias toward keeping high sums even with 3 colors
    for (const act of legalActions) {
      if (act.type === 'KEEP') continue;
      const sim = myHand.slice();
      sim[act.handIdx] = view.pool[act.poolIdx];
      const v = mediumVal(sim) + (rng() - 0.5) * 8;
      if (v > bestVal) { bestVal = v; bestAct = act; }
    }
    return makeDecision(bestAct, {
      tier: 'medium',
      strategy: 'meta_1ply_high_card_chase',
      depthOrRollouts: 0,
      evalScore: Math.round(bestVal),
      reasoning: `1-step high-number & color swap (${Math.round(bestVal)}).`,
    });
  }

  // Reconstruct EXACT cards opponent currently holds from public face-up pool swaps!
  const oppKnownHeld = [];
  const oppDroppedColors = new Set();
  for (const h of view.history || []) {
    if (h.playerId !== oppId || h.type !== 'SWAP') continue;
    if (h.dropped) {
      const idx = oppKnownHeld.findIndex((c) => c.color === h.dropped.color && c.num === h.dropped.num);
      if (idx !== -1) oppKnownHeld.splice(idx, 1);
      oppDroppedColors.add(h.dropped.color);
    }
    if (h.took) oppKnownHeld.push(h.took);
  }

  // HARD: Strict 4-color Quattro priority + 2-ply minimax against average unseen hand (without full swap-history reconstruction)
  if (difficulty === 'hard') {
    const seenBasic = new Set([...myHand, ...view.pool].map((c) => `${c.color}:${c.num}`));
    const unseenBasic = [];
    for (const col of ['red', 'blue', 'green', 'yellow']) {
      for (let n = 10; n >= 1; n--) if (!seenBasic.has(`${col}:${n}`)) unseenBasic.push({ color: col, num: n });
    }
    const estOpp = [unseenBasic[0], unseenBasic[4], unseenBasic[8], unseenBasic[12]].filter(Boolean);
    const isSecond = view.players[1]?.id === myId;
    const pliesLeft = (view.totalRounds - view.round) * 2 + (isSecond ? 1 : 2);
    const d = Math.min(2, pliesLeft);
    let bestAct = legalActions[0], bestVal = -Infinity;
    for (const act of legalActions) {
      const nh = myHand.slice(), np = view.pool.slice();
      if (act.type === 'SWAP') { nh[act.handIdx] = view.pool[act.poolIdx]; np[act.poolIdx] = myHand[act.handIdx]; }
      const v = abQuattro(nh, estOpp, np, d - 1, d === pliesLeft, false, -Infinity, Infinity);
      if (v > bestVal) { bestVal = v; bestAct = act; }
    }
    return makeDecision(bestAct, {
      tier: 'hard',
      strategy: 'two_ply_quattro_alphabeta',
      depthOrRollouts: `${d}-ply alpha-beta`,
      evalScore: Math.round(bestVal),
      reasoning: '2-ply alpha-beta balancing Quattro completion vs pool gifts.',
    });
  }

  // IMPOSSIBLE: Full Public-Swap History Reconstruction + 3-Ply Exact Endgame Alpha-Beta over 6 Belief Hands!
  const seenKey = new Set([...myHand, ...view.pool, ...oppKnownHeld].map((c) => `${c.color}:${c.num}`));
  const unseen = [];
  for (const col of ['red', 'blue', 'green', 'yellow']) {
    for (let n = 10; n >= 1; n--) {
      if (!seenKey.has(`${col}:${n}`)) unseen.push({ color: col, num: n });
    }
  }

  const isSecondSeat = view.players[1]?.id === myId;
  const exactPliesLeft = (view.totalRounds - view.round) * 2 + (isSecondSeat ? 1 : 2);
  const searchPlies = Math.min(3, exactPliesLeft);
  const reachesTerminal = searchPlies === exactPliesLeft;

  const numSamples = 6;
  const oppHands = [];
  for (let s = 0; s < numSamples; s++) {
    const shuf = shuffleWithRng(unseen, rng);
    // Prioritize colors opponent dropped (duplicate color inference!)
    shuf.sort((a, b) => (oppDroppedColors.has(b.color) ? 1 : 0) - (oppDroppedColors.has(a.color) ? 1 : 0));
    const sampled = oppKnownHeld.slice(0, 4);
    let ptr = 0;
    while (sampled.length < 4 && ptr < shuf.length) sampled.push(shuf[ptr++]);
    oppHands.push(sampled);
  }

  let bestAct = legalActions[0];
  let bestScore = -Infinity;
  for (const act of legalActions) {
    const nh = myHand.slice();
    const np = view.pool.slice();
    if (act.type === 'SWAP') {
      nh[act.handIdx] = view.pool[act.poolIdx];
      np[act.poolIdx] = myHand[act.handIdx];
    }
    let sum = 0;
    for (const estOpp of oppHands) {
      sum += abQuattro(nh, estOpp, np, searchPlies - 1, reachesTerminal, false, -Infinity, Infinity);
    }
    const val = sum / numSamples;
    if (val > bestScore) { bestScore = val; bestAct = act; }
  }

  return makeDecision(bestAct, {
    tier: 'impossible',
    strategy: 'swap_history_reconstruction_alphabeta',
    perfectionMode: PERFECTION_MODES.DEEP_SEARCH_APPROX,
    depthOrRollouts: `${searchPlies}-ply alpha-beta × ${numSamples} swap-tracked beliefs`,
    evalScore: Math.round(bestScore),
    reasoning: `Tracked ${oppKnownHeld.length} known opponent pool pick(s) + ${searchPlies}-ply alpha-beta pool denial.`,
  });
}
