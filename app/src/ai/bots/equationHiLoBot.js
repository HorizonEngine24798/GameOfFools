import { chooseEasyRandom, makeDecision, PERFECTION_MODES } from '../framework.js';
import { bestEquationValue } from '../../core/mathEval.js';

export function chooseEquationHiLoAction(view, legalActions, rng, difficulty) {
  if (difficulty === 'easy') return chooseEasyRandom(legalActions, rng, 'Equation Hi-Lo');
  const myId = view.viewerId;
  const myCards = [view.visibleHidden[myId], ...view.open[myId]];
  const myHi = bestEquationValue(myCards, ['+', '-', '*'], 20);
  const myLo = bestEquationValue(myCards, ['+', '-', '/'], 1);

  const hiAct = legalActions.find((a) => a.mode === 'HIGH');
  const loAct = legalActions.find((a) => a.mode === 'LOW');
  const swAct = legalActions.find((a) => a.mode === 'SWING');
  const foldAct = legalActions.find((a) => a.type === 'FOLD');

  // MEDIUM: Looks only at OWN cards (ignores opponents' 3 visible open cards!)
  if (difficulty === 'medium') {
    if (myHi.dist <= myLo.dist && myHi.dist <= 4) return makeDecision(hiAct, { tier: 'medium', strategy: 'meta_own_high', depthOrRollouts: 0, reasoning: `Own High dist=${myHi.dist}.` });
    if (myLo.dist <= 3) return makeDecision(loAct, { tier: 'medium', strategy: 'meta_own_low', depthOrRollouts: 0, reasoning: `Own Low dist=${myLo.dist}.` });
    return makeDecision(foldAct || hiAct, { tier: 'medium', strategy: 'meta_fold', depthOrRollouts: 0, reasoning: 'Weak equations.' });
  }

  // HARD & IMPOSSIBLE: Simulates ALL opponents' 3 visible open cards + sampled hidden card (0..10)!
  const samples = difficulty === 'impossible' ? 120 : 40;
  let winHi = 0, winLo = 0, winBoth = 0;

  for (let s = 0; s < samples; s++) {
    let bestOppHi = Infinity, bestOppLo = Infinity;
    for (const p of view.players) {
      if (p.id === myId || view.seatStatus?.[p.id] === 'FOLDED') continue;
      const simHidden = Math.floor(rng() * 11);
      const pCards = [simHidden, ...view.open[p.id]];
      const hDist = bestEquationValue(pCards, ['+', '-', '*'], 20).dist;
      const lDist = bestEquationValue(pCards, ['+', '-', '/'], 1).dist;
      // Opponent picks whichever side they are stronger on
      if (hDist <= lDist) bestOppHi = Math.min(bestOppHi, hDist);
      else bestOppLo = Math.min(bestOppLo, lDist);
    }
    const beatHi = myHi.dist <= bestOppHi;
    const beatLo = myLo.dist <= bestOppLo;
    if (beatHi) winHi++;
    if (beatLo) winLo++;
    if (beatHi && beatLo) winBoth++;
  }

  const pHi = winHi / samples;
  const pLo = winLo / samples;
  const pBoth = winBoth / samples;
  const halfPot = (view.pot + 4) * 0.5;
  const fullPot = view.pot + 4;

  const evHi = pHi * halfPot - hiAct.bet;
  const evLo = pLo * halfPot - loAct.bet;
  const evSw = pBoth * fullPot - swAct.bet;

  let best = foldAct;
  let bestEv = 0;
  for (const [act, ev] of [[swAct, evSw], [hiAct, evHi], [loAct, evLo]]) {
    if (act && ev > bestEv) { bestEv = ev; best = act; }
  }

  return makeDecision(best, {
    tier: difficulty,
    strategy: difficulty === 'impossible' ? 'exact_open_card_mc_hilo' : 'opponent_open_board_lookahead',
    perfectionMode: difficulty === 'impossible' ? PERFECTION_MODES.ISMCTS_APPROX : null,
    depthOrRollouts: `${samples} table sims`,
    evalScore: Number(bestEv.toFixed(2)),
    reasoning: `Simulated opponents' open cards: P(Hi)=${(pHi*100).toFixed(0)}%, P(Lo)=${(pLo*100).toFixed(0)}%, P(Swing)=${(pBoth*100).toFixed(0)}% → EV ${bestEv.toFixed(2)}.`,
  });
}
