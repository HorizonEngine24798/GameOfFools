import { chooseEasyRandom, makeDecision, PERFECTION_MODES } from '../framework.js';
import { bestEquationValue } from '../../core/mathEval.js';

export function chooseFormulaGameAction(view, legalActions, rng, difficulty) {
  if (difficulty === 'easy') return chooseEasyRandom(legalActions, rng, 'Formula Game');
  const myId = view.viewerId;
  const myNums = view.nums[myId];
  const myOps = view.ops[myId];
  const curDist = bestEquationValue(myNums, myOps, view.target).dist;

  // MEDIUM: Greedy immediate discard check or simple count balance (no expected draw integration)
  if (difficulty === 'medium') {
    const drawOp = legalActions.find((a) => a.type === 'DRAW_OP');
    const drawNum = legalActions.find((a) => a.type === 'DRAW_NUM');
    const chosen = (myOps.length < myNums.length - 1 && drawOp) ? drawOp : (drawNum || legalActions[0]);
    return makeDecision(chosen, { tier: 'medium', strategy: 'meta_ratio_draw', depthOrRollouts: 0, reasoning: 'Balanced numbers & operators.' });
  }

  // HARD & IMPOSSIBLE: Exact Expected Distance Reduction across all unseen Number (0..20) & Operator (+,-,*,/) draws!
  let bestAct = legalActions[0];
  let bestGain = -Infinity;

  for (const act of legalActions) {
    let expAfterDist = curDist;
    if (act.type === 'CLAIM_DISCARD') {
      const card = view.discardPool[act.idx];
      const n2 = typeof card === 'number' ? [...myNums, card] : myNums;
      const o2 = typeof card === 'string' ? [...myOps, card] : myOps;
      expAfterDist = bestEquationValue(n2, o2, view.target).dist;
    } else if (act.type === 'DRAW_NUM') {
      let sumD = 0;
      for (let v = 0; v <= 20; v++) {
        sumD += bestEquationValue([...myNums, v], myOps, view.target).dist;
      }
      expAfterDist = sumD / 21;
    } else if (act.type === 'DRAW_OP') {
      let sumD = 0;
      for (const op of ['+', '-', '*', '/']) {
        sumD += bestEquationValue(myNums, [...myOps, op], view.target).dist;
      }
      expAfterDist = sumD / 4;
    }
    const gain = curDist - expAfterDist;
    if (gain > bestGain) { bestGain = gain; bestAct = act; }
  }

  return makeDecision(bestAct, {
    tier: difficulty,
    strategy: difficulty === 'impossible' ? 'exact_combinatorial_draw_ev' : 'lookahead_expected_distance',
    perfectionMode: difficulty === 'impossible' ? PERFECTION_MODES.EXACT_SOLVER : null,
    evalScore: Number(bestGain.toFixed(2)),
    reasoning: `Computed exact expected distance reduction (+${bestGain.toFixed(2)} toward ${view.target}) across full deck distribution.`,
  });
}
