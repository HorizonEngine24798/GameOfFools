import { chooseEasyRandom, makeDecision, PERFECTION_MODES } from '../framework.js';
import { bestEquationValue } from '../../core/mathEval.js';

export function chooseExpressionAuctionAction(view, legalActions, rng, difficulty) {
  if (difficulty === 'easy') return chooseEasyRandom(legalActions, rng, 'Expression Auction');
  const myId = view.viewerId;
  const lot = view.currentLot;
  const curEq = bestEquationValue(view.nums[myId], view.ops[myId], view.targetValue);
  const newNums = lot.kind === 'num' ? [...view.nums[myId], lot.val] : view.nums[myId];
  const newOps = lot.kind === 'op' ? [...view.ops[myId], lot.val] : view.ops[myId];
  const afterEq = bestEquationValue(newNums, newOps, view.targetValue);
  const gain = curEq.dist - afterEq.dist;
  const sorted = legalActions.slice().sort((a, b) => a.cube - b.cube);

  // MEDIUM: Simple proportional cube (no collision modeling, no future-lot planning)
  if (difficulty === 'medium') {
    const idx = gain >= 5 ? sorted.length - 1 : gain > 0 ? Math.floor(sorted.length * 0.5) : 0;
    return makeDecision(sorted[idx], { tier: 'medium', strategy: 'meta_proportional_cube', depthOrRollouts: 0, reasoning: `Gain=${gain}; spent cube ${sorted[idx].cube}.` });
  }

  // HARD & IMPOSSIBLE: Multi-player Unique-Bid Collision Simulation (Monte Carlo over N-1 rivals!)
  const remLots = Math.max(1, view.totalLots - view.lotIdx);
  const rollouts = difficulty === 'impossible' ? 160 : 50;
  let bestAct = sorted[0];
  let bestEv = -Infinity;

  for (const act of sorted) {
    let evSum = 0;
    // Opportunity cost of spending high cube `c` early
    const cubeCost = (act.cube / 10) * (remLots / view.totalLots) * 3.8;
    for (let r = 0; r < rollouts; r++) {
      const bids = [act.cube];
      for (let p = 1; p < view.players.length; p++) {
        // Rivals bid higher when lot is an operator or high-utility number
        const highInterest = lot.kind === 'op' || lot.val >= 5;
        const rivalCube = highInterest ? 4 + Math.floor(rng() * 7) : 1 + Math.floor(rng() * 5);
        bids.push(rivalCube);
      }
      const freq = {};
      for (const b of bids) freq[b] = (freq[b] || 0) + 1;
      let winVal = -1;
      for (const b of bids) if (freq[b] === 1 && b > winVal) winVal = b;
      const weWon = freq[act.cube] === 1 && act.cube === winVal;
      evSum += (weWon ? Math.max(1, gain + (afterEq.dist === 0 ? 12 : 0)) : 0) - cubeCost;
    }
    const ev = evSum / rollouts;
    if (ev > bestEv) { bestEv = ev; bestAct = act; }
  }

  return makeDecision(bestAct, {
    tier: difficulty,
    strategy: difficulty === 'impossible' ? 'unique_bid_equilibrium_mc' : 'collision_avoidance_lookahead',
    perfectionMode: difficulty === 'impossible' ? PERFECTION_MODES.ISMCTS_APPROX : null,
    depthOrRollouts: `${rollouts} unique-bid sims`,
    evalScore: Number(bestEv.toFixed(2)),
    reasoning: `Simulated ${rollouts} unique-bid collision tables; cube ${bestAct.cube} maximizes net win-uniqueness minus future opportunity cost.`,
  });
}
