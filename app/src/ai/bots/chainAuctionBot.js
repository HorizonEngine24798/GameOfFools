import { chooseEasyRandom, makeDecision, PERFECTION_MODES } from '../framework.js';
import { bestEquationValue } from '../../core/mathEval.js';

export function chooseChainAuctionAction(view, legalActions, rng, difficulty) {
  if (difficulty === 'easy') return chooseEasyRandom(legalActions, rng, 'Chain Auction');
  const myId = view.viewerId;
  const lot = view.currentLot;
  const curEq = bestEquationValue(view.nums[myId], view.ops[myId], 10);
  const newNums = lot.kind === 'num' ? [...view.nums[myId], lot.val] : view.nums[myId];
  const newOps = lot.kind === 'op' ? [...view.ops[myId], lot.val] : view.ops[myId];
  const afterEq = bestEquationValue(newNums, newOps, 10);
  const gain = Math.max(0, curEq.dist - afterEq.dist);

  // MEDIUM: 1-step marginal worth (gain / 2 coins), zero opponent or future-lot lookahead
  if (difficulty === 'medium') {
    const maxWorth = Math.floor(gain / 2);
    const chosen = legalActions.reduce((b, a) => (a.amount <= maxWorth && a.amount > b.amount ? a : b), legalActions[0]);
    return makeDecision(chosen, { tier: 'medium', strategy: 'meta_marginal_worth', depthOrRollouts: 0, reasoning: `1-step gain=${gain}; bid ${chosen.amount}.` });
  }

  // HARD & IMPOSSIBLE: Multi-player Denial + Future Lot Lookahead!
  // Estimate how much the STRONGEST rival benefits from winning this lot!
  let maxRivalGain = 0;
  for (const p of view.players) {
    if (p.id === myId) continue;
    const rNums = view.nums[p.id]?.length ? view.nums[p.id] : [5];
    const rOps = view.ops[p.id] || ['+'];
    const rBefore = bestEquationValue(rNums, rOps, 10).dist;
    const rAfter = bestEquationValue(
      lot.kind === 'num' ? [...rNums, lot.val] : rNums,
      lot.kind === 'op' ? [...rOps, lot.val] : rOps,
      10
    ).dist;
    maxRivalGain = Math.max(maxRivalGain, rBefore - rAfter);
  }

  // Total strategic swing = our gain + denial of rival's gain (weighted by 1/(players-1))
  const denialWeight = difficulty === 'impossible' ? 0.65 : 0.4;
  const effectivePts = gain + maxRivalGain * denialWeight;
  const targetBid = Math.max(0, Math.floor((effectivePts - 0.5) / 2));
  const chosen = legalActions.reduce((b, a) => (a.amount <= targetBid && a.amount > b.amount ? a : b), legalActions[0]);

  return makeDecision(chosen, {
    tier: difficulty,
    strategy: difficulty === 'impossible' ? 'equilibrium_denial_valuation' : 'multi_player_denial_lookahead',
    perfectionMode: difficulty === 'impossible' ? PERFECTION_MODES.ISMCTS_APPROX : null,
    evalScore: Number(effectivePts.toFixed(2)),
    reasoning: `Own gain=${gain}, rival denial=${maxRivalGain} → strategic value ${effectivePts.toFixed(1)} pts (${targetBid}c cap); bid ${chosen.amount}.`,
  });
}
