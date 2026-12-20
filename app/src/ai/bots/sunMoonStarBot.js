import { chooseEasyRandom, makeDecision, PERFECTION_MODES } from '../framework.js';
import { SYMBOLS } from '../../games/sunMoonStar.js';

export function chooseSunMoonStarAction(view, legalActions, rng, difficulty) {
  if (difficulty === 'easy') return chooseEasyRandom(legalActions, rng, 'Sun, Moon, and Star');

  const pool = view.remainingPool;
  const total = (pool.sun + pool.moon + pool.star) || 1;
  const probs = { sun: pool.sun / total, moon: pool.moon / total, star: pool.star / total };

  let bestAct = legalActions[0];
  let bestEv = -Infinity;
  for (const act of legalActions) {
    const p = probs[act.symbol];
    const ev = p * (act.amount * 2) - (1 - p) * act.amount;
    if (ev > bestEv) {
      bestEv = ev;
      bestAct = act;
    }
  }

  return makeDecision(bestAct, {
    tier: difficulty,
    strategy: difficulty === 'medium' ? 'meta_pool_highest_symbol' : 'exact_bayesian_cup_ev',
    perfectionMode: difficulty === 'impossible' ? PERFECTION_MODES.EXACT_SOLVER : null,
    perfectionNote: difficulty === 'impossible' ? 'Exact Bayesian 3x-payout EV over remaining cup multiset.' : null,
    evalScore: Number(bestEv.toFixed(2)),
    reasoning: `Remaining cups S:${pool.sun} M:${pool.moon} ★:${pool.star}; bet ${bestAct.amount} on ${bestAct.symbol.toUpperCase()} (EV ${bestEv.toFixed(2)}).`,
  });
}
