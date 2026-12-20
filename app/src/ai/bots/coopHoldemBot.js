import { chooseEasyRandom, makeDecision, PERFECTION_MODES } from '../framework.js';
import { shuffleWithRng } from '../../core/rng.js';

function scoreCoopHand(hole, comm) {
  const all = [...hole, ...comm];
  const counts = {};
  for (const c of all) counts[c] = (counts[c] || 0) + 1;
  const maxPair = Math.max(...Object.values(counts));
  const sorted = hole.slice().sort((a, b) => b - a);
  return maxPair * 100 + sorted[0] * 5 + sorted[1];
}

export function chooseCoopHoldemAction(view, legalActions, rng, difficulty) {
  if (difficulty === 'easy') return chooseEasyRandom(legalActions, rng, "Coop Hold'em");
  const myId = view.viewerId;
  const hole = view.visibleHole[myId];
  const myScore = scoreCoopHand(hole, view.community);

  const raiseAct = legalActions.find((a) => a.type === 'RAISE');
  const callAct = legalActions.find((a) => a.type === 'CALL');
  const foldAct = legalActions.find((a) => a.type === 'FOLD');

  // MEDIUM: 1-step static strength threshold (no opponent range simulation)
  if (difficulty === 'medium') {
    const chosen = myScore >= 245 && raiseAct ? raiseAct : myScore < 160 && foldAct ? foldAct : callAct;
    return makeDecision(chosen, { tier: 'medium', strategy: 'meta_pair_threshold', depthOrRollouts: 0, evalScore: myScore, reasoning: `Static hand score ${myScore}.` });
  }

  // HARD & IMPOSSIBLE: Monte Carlo Multi-Way Equity against N-1 remaining players!
  const deck = [];
  for (let v = 2; v <= 14; v++) { deck.push(v); deck.push(v); }
  for (const used of [...hole, ...view.community]) {
    const idx = deck.indexOf(used);
    if (idx !== -1) deck.splice(idx, 1);
  }

  const activeOpps = view.players.filter((p) => p.id !== myId && !view.folded?.[p.id]).length;
  const rollouts = difficulty === 'impossible' ? 200 : 60;
  let wins = 0;

  for (let r = 0; r < rollouts; r++) {
    const shuf = shuffleWithRng(deck, rng);
    let bestOpp = -1;
    for (let k = 0; k < activeOpps; k++) {
      const oppHole = [shuf[k * 2], shuf[k * 2 + 1]];
      const s = scoreCoopHand(oppHole, view.community);
      if (s > bestOpp) bestOpp = s;
    }
    if (myScore > bestOpp) wins += 1;
    else if (myScore === bestOpp) wins += 0.5;
  }

  const equity = wins / rollouts;
  const callEv = equity * (view.pot + callAct.amount * (activeOpps + 1)) - callAct.amount;
  const raiseEv = raiseAct ? equity * (view.pot + raiseAct.amount * (1 + activeOpps * 0.7)) - raiseAct.amount : -Infinity;

  let chosen = callAct;
  if (raiseEv > callEv && raiseEv > 0 && raiseAct) chosen = raiseAct;
  else if (callEv < 0 && foldAct) chosen = foldAct;

  return makeDecision(chosen, {
    tier: difficulty,
    strategy: difficulty === 'impossible' ? 'exact_multiway_mc_pot_odds' : 'multiway_equity_lookahead',
    perfectionMode: difficulty === 'impossible' ? PERFECTION_MODES.ISMCTS_APPROX : null,
    depthOrRollouts: `${rollouts} multiway sims`,
    evalScore: Number(Math.max(0, callEv, raiseEv).toFixed(2)),
    reasoning: `Simulated ${rollouts} ${activeOpps + 1}-handed boards: equity ${(equity * 100).toFixed(0)}%, Call EV ${callEv.toFixed(1)}, Raise EV ${raiseEv.toFixed(1)}.`,
  });
}
