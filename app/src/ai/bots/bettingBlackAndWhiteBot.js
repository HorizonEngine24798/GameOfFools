import { chooseEasyRandom, makeDecision, PERFECTION_MODES } from '../framework.js';
import { shuffleWithRng } from '../../core/rng.js';

export function chooseBettingBlackAndWhiteAction(view, legalActions, rng, difficulty) {
  // Pre-match setup phase: craft strategic 10-tile order & 30-chip distribution!
  if (view.subPhase === 'setup') {
    if (difficulty === 'easy') {
      return makeDecision(legalActions[0], { tier: 'easy', strategy: 'random_schedule', reasoning: 'Locked random tile & chip schedule.' });
    }
    const queue = shuffleWithRng([0, 1, 2, 3, 4, 5, 6, 7, 8, 9], rng);
    const alloc = Array(10).fill(1);
    let rem = (view.startingChips || 30) - 10;

    if (difficulty === 'medium') {
      // Meta: stack chips proportionally on tiles 6..9
      for (let i = 0; i < 10 && rem > 0; i++) {
        if (queue[i] >= 6) {
          const add = Math.min(rem, 4);
          alloc[i] += add;
          rem -= add;
        }
      }
      alloc[0] += rem;
    } else {
      // Hard & Impossible: Deceptive polarized Nash-inspired schedule!
      // Put heavy Polarized bets (5-6 chips) on 8, 9 AND one low bluff tile (0 or 1), while trapping 7 with 2 chips!
      const idx9 = queue.indexOf(9);
      const idx8 = queue.indexOf(8);
      const idx0 = queue.indexOf(0);
      const idx7 = queue.indexOf(7);
      const targets = [idx9, idx8, idx0, idx7];
      const weights = difficulty === 'impossible' ? [6, 5, 5, 2] : [5, 5, 4, 3];
      for (let k = 0; k < targets.length && rem > 0; k++) {
        const add = Math.min(rem, weights[k]);
        alloc[targets[k]] += add;
        rem -= add;
      }
      let ptr = 0;
      while (rem > 0) { alloc[ptr % 10]++; rem--; ptr++; }
    }
    return makeDecision({ type: 'LOCK_SETUP', queue, alloc }, {
      tier: difficulty,
      strategy: difficulty === 'medium' ? 'meta_top_heavy_schedule' : 'polarized_bluff_trap_schedule',
      perfectionMode: difficulty === 'impossible' ? PERFECTION_MODES.NASH_EQUILIBRIUM : null,
      reasoning: 'Constructed polarized 30-chip schedule mixing high-value bets with low-tile bluff & 7-tile trap.',
    });
  }

  if (difficulty === 'easy') return chooseEasyRandom(legalActions, rng, 'Betting Black and White');
  if (legalActions.length === 1) {
    return makeDecision(legalActions[0], { tier: difficulty, strategy: 'forced', reasoning: 'Single legal response.' });
  }

  const myId = view.viewerId;
  const oppId = view.players.find((p) => p.id !== myId).id;
  const rIdx = view.round - 1;
  const myTile = view.myQueue[rIdx];
  const oppColor = view.currentColors[oppId];
  const myBet = view.currentBets[myId];
  const oppBet = view.currentBets[oppId];

  // Track already-revealed opponent tiles to narrow remaining pool of oppColor!
  const seenOppTiles = new Set();
  for (const h of view.history) {
    if (h.tiles && h.tiles[oppId] !== undefined && h.tiles[oppId] !== null) {
      seenOppTiles.add(h.tiles[oppId]);
    }
  }
  const basePool = oppColor === 'black' ? [0, 2, 4, 6, 8] : [1, 3, 5, 7, 9];
  const remPool = basePool.filter((t) => !seenOppTiles.has(t));
  const pool = remPool.length > 0 ? remPool : basePool;

  const rawWinProb = pool.filter((t) => myTile > t).length / pool.length;
  const rawTieProb = pool.filter((t) => myTile === t).length / pool.length;
  const equity = rawWinProb + 0.5 * rawTieProb;

  if (difficulty === 'medium') {
    const act = { type: equity >= 0.45 ? 'MATCH_BET' : 'FOLD' };
    return makeDecision(act, {
      tier: 'medium',
      strategy: 'meta_color_equity',
      depthOrRollouts: 0,
      reasoning: `Tile ${myTile} vs ${oppColor} (${(equity * 100).toFixed(0)}% equity); chose ${act.type}.`,
    });
  }

  // Hard & Impossible: Factor future chip-starvation cost of borrowing from upcoming high tiles!
  const extraNeeded = oppBet - myBet;
  let futureOpportunityCost = 0;
  if (extraNeeded > view.wonChips[myId]) {
    const borrowAmt = extraNeeded - view.wonChips[myId];
    futureOpportunityCost = borrowAmt * 0.35; // Weakens future rounds!
  }
  const signalTilt = Math.min(0.22, (oppBet - 3) * 0.045);
  const adjEquity = Math.max(0.05, equity - signalTilt);
  const matchEv = adjEquity * (oppBet * 2) - oppBet - futureOpportunityCost;
  const foldEv = -myBet;

  const act = { type: matchEv >= foldEv ? 'MATCH_BET' : 'FOLD' };
  return makeDecision(act, {
    tier: difficulty,
    strategy: difficulty === 'impossible' ? 'exact_pool_and_borrow_ev' : 'multi_round_borrow_lookahead',
    perfectionMode: difficulty === 'impossible' ? PERFECTION_MODES.NASH_EQUILIBRIUM : null,
    evalScore: Number(Math.max(matchEv, foldEv).toFixed(2)),
    reasoning: `Counted remaining ${oppColor} pool [${pool.join(',')}], match EV ${matchEv.toFixed(2)} (incl. borrow cost ${futureOpportunityCost.toFixed(1)}) vs fold ${foldEv}.`,
  });
}
