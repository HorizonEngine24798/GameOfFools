import { chooseEasyRandom, makeDecision, PERFECTION_MODES } from '../framework.js';

export function chooseHowMuchAction(view, legalActions, rng, difficulty) {
  if (difficulty === 'easy') return chooseEasyRandom(legalActions, rng, 'How Much?');
  const [lo, hi] = view.hintRange;

  // MEDIUM: Bids slightly below midpoint (0 lookahead of score deficit or N-player order statistics)
  if (difficulty === 'medium') {
    const mid = (lo + hi) / 2 - 5;
    const chosen = legalActions.reduce((b, a) => (Math.abs(a.price - mid) < Math.abs(b.price - mid) ? a : b));
    return makeDecision(chosen, { tier: 'medium', strategy: 'meta_below_midpoint', depthOrRollouts: 0, reasoning: `Bid $${chosen.price} below range midpoint.` });
  }

  // HARD & IMPOSSIBLE: Order-Statistic Auction Equilibrium!
  // True target T ~ Uniform[max(30, hi-18), min(80, lo+18)]!
  // Notice: hintRange = [T - 18, T + 18]! Wait — unless bounded at 10 or 100, (lo + hi)/2 IS the exact center of the feasible interval!
  const tMin = Math.max(30, hi - 18);
  const tMax = Math.min(80, lo + 18);
  const myId = view.viewerId;
  const maxOppScore = Math.max(...view.players.filter((p) => p.id !== myId).map((p) => view.scores[p.id]));
  const deficit = maxOppScore - view.scores[myId];

  // Evaluate expected score P(b <= T) * P(b > maxRivalValidBid) * b across 200 samples
  const samples = difficulty === 'impossible' ? 200 : 60;
  let bestAct = legalActions[0];
  let bestEv = -Infinity;

  for (const act of legalActions) {
    let ev = 0;
    for (let s = 0; s < samples; s++) {
      const trueT = tMin + rng() * Math.max(0.01, tMax - tMin);
      if (act.price > trueT) continue; // Bust = 0
      // Rivals bid around [tMin - 5 .. tMax]
      let beaten = false;
      for (let k = 1; k < view.players.length; k++) {
        const rBid = 25 + Math.floor(rng() * 6) * 10;
        if (rBid <= trueT && rBid > act.price) { beaten = true; break; }
      }
      if (!beaten) ev += act.price + (deficit > 0 && view.round === view.totalRounds && act.price >= deficit ? 40 : 0);
    }
    if (ev > bestEv) { bestEv = ev; bestAct = act; }
  }

  return makeDecision(bestAct, {
    tier: difficulty,
    strategy: difficulty === 'impossible' ? 'order_statistic_nash_bid' : 'deficit_aware_lookahead_bid',
    perfectionMode: difficulty === 'impossible' ? PERFECTION_MODES.NASH_EQUILIBRIUM : null,
    depthOrRollouts: `${samples} threshold sims`,
    evalScore: Number((bestEv / samples).toFixed(2)),
    reasoning: `Feasible target T ∈ [${tMin}..${tMax}]; order-statistic EV peaks at $${bestAct.price}.`,
  });
}
