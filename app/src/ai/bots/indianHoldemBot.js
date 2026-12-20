import { chooseEasyRandom, makeDecision, PERFECTION_MODES } from '../framework.js';
import { evalHoldemHand } from '../../games/indianHoldem.js';
import { solveZeroSumMatrixGame, sampleFromDistribution } from '../search.js';

export function chooseIndianHoldemAction(view, legalActions, rng, difficulty) {
  if (difficulty === 'easy') return chooseEasyRandom(legalActions, rng, "Indian Hold'em");

  const myId = view.viewerId;
  const oppId = view.players.find((p) => p.id !== myId).id;
  const oppCard = view.visibleCards[oppId];
  const [c1, c2] = view.community;
  const oppHand = evalHoldemHand(oppCard, c1, c2);

  // Count remaining 40-card deck
  const counts = Array(11).fill(4);
  counts[0] = 0;
  for (const d of view.discard) if (counts[d] > 0) counts[d]--;
  if (counts[oppCard] > 0) counts[oppCard]--;
  if (counts[c1] > 0) counts[c1]--;
  if (counts[c2] > 0) counts[c2]--;

  let total = 0, wins = 0, ties = 0, penRisk = 0;
  for (let v = 1; v <= 10; v++) {
    const w = counts[v];
    if (w <= 0) continue;
    total += w;
    const h = evalHoldemHand(v, c1, c2);
    if (h.score > oppHand.score) wins += w;
    else if (h.score === oppHand.score) ties += w;
    if (h.rank >= 2) penRisk += w;
  }
  const equity = total > 0 ? (wins + 0.5 * ties) / total : 0.5;
  const pStraightOrTrips = total > 0 ? penRisk / total : 0.1;

  const foldAct = legalActions.find((a) => a.type === 'FOLD');
  const callAct = legalActions.find((a) => a.type === 'CALL');
  const raises = legalActions.filter((a) => a.type === 'RAISE');

  if (difficulty === 'medium') {
    if (oppHand.rank >= 2 && raises.length > 0) {
      return makeDecision(raises[0], {
        tier: 'medium',
        strategy: 'meta_straight_trap',
        depthOrRollouts: 0,
        reasoning: `Opponent has ${oppHand.name}; raised to induce 10-chip Straight/Trips fold penalty.`,
      });
    }
    if (foldAct && equity < 0.3 && pStraightOrTrips < 0.15) {
      return makeDecision(foldAct, { tier: 'medium', strategy: 'meta_fold_weak', reasoning: `Equity ${(equity*100).toFixed(0)}% vs ${oppHand.name}; folded.` });
    }
    return makeDecision(equity > 0.65 && raises.length > 0 ? raises[0] : callAct, {
      tier: 'medium',
      strategy: 'meta_equity_play',
      reasoning: `Counted equity ${(equity * 100).toFixed(0)}% vs ${oppHand.name}.`,
    });
  }

  // HARD & IMPOSSIBLE: Solve Nash Equilibrium over Fold / Call / Raise
  const matrix = legalActions.map((act) => {
    if (act.type === 'FOLD') {
      const ev = -pStraightOrTrips * view.penalty;
      return [ev, ev];
    }
    if (act.type === 'CALL') {
      const ev = equity * (view.pot + act.amount) - act.amount;
      return [ev, ev];
    }
    const oppFoldEv = view.pot + (oppHand.rank >= 2 ? view.penalty : 0);
    const oppCallEv = equity * (view.pot + act.totalAdd * 2) - act.totalAdd;
    return [oppFoldEv, oppCallEv];
  });

  const { rowStrategy, gameValue } = solveZeroSumMatrixGame(matrix, difficulty === 'impossible' ? 400 : 120);
  const idx = difficulty === 'impossible' ? sampleFromDistribution(rowStrategy, rng) : rowStrategy.indexOf(Math.max(...rowStrategy));
  const chosen = legalActions[idx];

  return makeDecision(chosen, {
    tier: difficulty,
    strategy: difficulty === 'impossible' ? 'bayesian_nash_holdem' : 'multi_turn_bet_ev',
    perfectionMode: difficulty === 'impossible' ? PERFECTION_MODES.NASH_EQUILIBRIUM : null,
    depthOrRollouts: difficulty === 'impossible' ? '400 CFR iters' : '120 CFR iters',
    evalScore: Number(gameValue.toFixed(2)),
    reasoning: `Equity ${(equity * 100).toFixed(0)}% vs ${oppHand.name} (P(pen)=${(pStraightOrTrips*100).toFixed(0)}%); chose ${chosen.type} (EV ${gameValue.toFixed(2)}).`,
  });
}
