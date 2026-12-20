import { chooseEasyRandom, makeDecision, PERFECTION_MODES } from '../framework.js';
import { solveZeroSumMatrixGame, sampleFromDistribution } from '../search.js';

export function chooseBlackAndWhite2Action(view, legalActions, rng, difficulty) {
  if (difficulty === 'easy') return chooseEasyRandom(legalActions, rng, 'Black and White 2');

  const myId = view.viewerId;
  const oppId = view.players.find((p) => p.id !== myId).id;
  const myPts = view.points[myId];
  const remRounds = view.totalRounds - view.round + 1;
  const oppLamp = view.lamps[oppId]; // 1..5 -> approx [oppLamp*20 - 19 .. oppLamp*20]
  const estOppPts = Math.max(0, oppLamp * 20 - 10);
  const avgRem = myPts / remRounds;

  if (difficulty === 'medium') {
    if (view.currentPlay && view.currentPlay.firstPlayerId === oppId) {
      const isWhite = view.currentPlay.firstColor === 'white';
      const target = isWhite ? Math.min(myPts, Math.max(12, Math.round(estOppPts / remRounds) + 3)) : 10;
      const chosen = legalActions.reduce((best, a) =>
        Math.abs(a.amount - target) < Math.abs(best.amount - target) ? a : best
      );
      return makeDecision(chosen, {
        tier: 'medium',
        strategy: isWhite ? 'meta_counter_white' : 'meta_snipe_black',
        depthOrRollouts: 0,
        reasoning: `Opponent played ${view.currentPlay.firstColor.toUpperCase()} (lamp ${oppLamp}); bid ${chosen.amount} pts.`,
      });
    }
    const target = Math.round(avgRem);
    const chosen = legalActions.reduce((best, a) =>
      Math.abs(a.amount - target) < Math.abs(best.amount - target) ? a : best
    );
    return makeDecision(chosen, {
      tier: 'medium',
      strategy: 'meta_budget_pace',
      depthOrRollouts: 0,
      reasoning: `Paced 99-point budget (${myPts} left / ${remRounds} rounds) with bid ${chosen.amount}.`,
    });
  }

  // HARD & IMPOSSIBLE: Solve zero-sum bid matrix against estimated opponent budget & lamp
  const oppBids = [0, 5, 10, 15, 22, 30].filter((b) => b <= estOppPts + 10);
  const matrix = legalActions.map((a) =>
    oppBids.map((ob) => {
      const win = a.amount > ob ? 1 : ob > a.amount ? -1 : 0;
      const remMargin = (myPts - a.amount) - (estOppPts - ob);
      return win * 2.5 + remMargin * 0.03;
    })
  );
  const { rowStrategy, gameValue } = solveZeroSumMatrixGame(matrix, difficulty === 'impossible' ? 400 : 120);
  const idx = difficulty === 'impossible'
    ? sampleFromDistribution(rowStrategy, rng)
    : rowStrategy.indexOf(Math.max(...rowStrategy));
  const chosen = legalActions[idx];

  return makeDecision(chosen, {
    tier: difficulty,
    strategy: difficulty === 'impossible' ? 'nash_budget_equilibrium' : 'multi_round_budget_lookahead',
    perfectionMode: difficulty === 'impossible' ? PERFECTION_MODES.NASH_EQUILIBRIUM : null,
    perfectionNote: difficulty === 'impossible' ? 'Regret-Matching Nash over 99-point budget & 20-pt lamp uncertainty.' : null,
    depthOrRollouts: difficulty === 'impossible' ? '400 CFR iters' : '120 CFR iters',
    evalScore: Number(gameValue.toFixed(2)),
    reasoning: `Solved budget equilibrium vs lamp ${oppLamp} (~${estOppPts} pts); bid ${chosen.amount} (EV ${gameValue.toFixed(2)}).`,
  });
}
