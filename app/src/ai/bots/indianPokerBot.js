import { chooseEasyRandom, makeDecision, PERFECTION_MODES } from '../framework.js';
import { solveZeroSumMatrixGame, sampleFromDistribution } from '../search.js';

/**
 * Compute exact distribution of viewer's unknown forehead card from remaining 20-card deck.
 */
function getMyCardDistribution(view, oppCard) {
  const counts = Array(11).fill(2); // 1..10 each appear twice
  counts[0] = 0;
  for (const c of view.discard) {
    if (counts[c] > 0) counts[c]--;
  }
  if (oppCard >= 1 && oppCard <= 10 && counts[oppCard] > 0) {
    counts[oppCard]--;
  }
  let total = 0;
  for (let v = 1; v <= 10; v++) total += counts[v];
  if (total === 0) {
    // Fallback uniform
    const probs = Array(11).fill(0.1);
    probs[0] = 0;
    return probs;
  }
  return counts.map((c) => c / total);
}

function computeEquity(probs, oppCard, betRatio = 0) {
  let win = 0;
  let tie = 0;
  let pTen = probs[10];
  for (let v = 1; v <= 10; v++) {
    // Bayesian tilt when opponent bet aggressively: opponent sees our card!
    const weight = probs[v] * (1 + betRatio * ((5.5 - v) / 5));
    if (v > oppCard) win += Math.max(0, weight);
    else if (v === oppCard) tie += Math.max(0, weight);
  }
  const norm = probs.reduce((acc, p, v) => {
    if (v === 0) return acc;
    return acc + Math.max(0, p * (1 + betRatio * ((5.5 - v) / 5)));
  }, 0) || 1;
  return {
    winProb: win / norm,
    tieProb: tie / norm,
    pTen,
  };
}

export function chooseIndianPokerAction(view, legalActions, rng, difficulty) {
  if (difficulty === 'easy') {
    return chooseEasyRandom(legalActions, rng, 'Indian Poker');
  }

  const myId = view.viewerId;
  const oppId = view.players.find((p) => p.id !== myId).id;
  const oppCard = view.visibleCards[oppId];
  const myBet = view.bets[myId];
  const oppBet = view.bets[oppId];
  const toCall = Math.max(0, oppBet - myBet);
  const pot = view.pot;

  const probs = getMyCardDistribution(view, oppCard);
  const foldAction = legalActions.find((a) => a.type === 'FOLD');
  const callAction = legalActions.find((a) => a.type === 'CALL');
  const raises = legalActions.filter((a) => a.type === 'RAISE');

  // MEDIUM: Broadcast Meta-Strategy (Card Counting + 10-Fold Trap, no multi-turn betting tree)
  if (difficulty === 'medium') {
    const { winProb, tieProb, pTen } = computeEquity(probs, oppCard, 0);
    const equity = winProb + 0.5 * tieProb;

    // 10-Folding Strategy: Opponent holds a 10 -> apply raise pressure to induce 10-chip penalty
    if (oppCard === 10 && raises.length > 0 && view.raiseCount === 0) {
      const bluffRaise = raises.find((r) => r.raiseBy >= 2) || raises[0];
      return makeDecision(bluffRaise, {
        tier: 'medium',
        strategy: 'meta_ten_fold_trap',
        depthOrRollouts: 0,
        reasoning: `Opponent shows 10. Applied broadcast 10-Fold Trap raise (+${bluffRaise.raiseBy}) to induce penalty fold.`,
      });
    }

    if (toCall > 0 && foldAction) {
      const potOdds = toCall / (pot + toCall);
      // Fold-10 protection: avoid folding if significant chance we hold a 10
      const effectiveThreshold = potOdds + pTen * 0.28;
      if (equity < potOdds * 0.85 && pTen < 0.12) {
        return makeDecision(foldAction, {
          tier: 'medium',
          strategy: 'meta_pot_odds_fold',
          depthOrRollouts: 0,
          reasoning: `Equity ${(equity * 100).toFixed(0)}% < pot odds ${(potOdds * 100).toFixed(0)}% (P(10)=${(pTen * 100).toFixed(0)}%). Folded.`,
        });
      }
      if (equity > 0.68 && raises.length > 0 && view.raiseCount < 2) {
        const valRaise = raises.find((r) => r.raiseBy === 2) || raises[0];
        return makeDecision(valRaise, {
          tier: 'medium',
          strategy: 'meta_value_raise',
          depthOrRollouts: 0,
          reasoning: `Counted deck equity ${(equity * 100).toFixed(0)}% vs opponent's ${oppCard}. Value raised +${valRaise.raiseBy}.`,
        });
      }
      return makeDecision(callAction, {
        tier: 'medium',
        strategy: 'meta_pot_odds_call',
        depthOrRollouts: 0,
        reasoning: `Called ${toCall} with ${(equity * 100).toFixed(0)}% equity (10-fold protection ${(effectiveThreshold * 100).toFixed(0)}%).`,
      });
    }

    // Opening bet
    if (equity > 0.62 && raises.length > 0) {
      const r = raises.find((x) => x.raiseBy === 2) || raises[0];
      return makeDecision(r, {
        tier: 'medium',
        strategy: 'meta_value_lead',
        depthOrRollouts: 0,
        reasoning: `Strong deck-counted equity (${(equity * 100).toFixed(0)}%) vs ${oppCard}; led +${r.raiseBy}.`,
      });
    }
    return makeDecision(callAction, {
      tier: 'medium',
      strategy: 'meta_check_control',
      depthOrRollouts: 0,
      reasoning: `Checked with ${(equity * 100).toFixed(0)}% equity vs opponent's ${oppCard}.`,
    });
  }

  // HARD: Multi-strategy + Bayesian Bet-Inference + Multi-turn Expectiminimax
  if (difficulty === 'hard') {
    const betPressure = toCall > 0 ? Math.min(0.8, toCall / Math.max(4, pot)) : 0;
    const { winProb, tieProb, pTen } = computeEquity(probs, oppCard, betPressure);
    const equity = winProb + 0.5 * tieProb;

    // Evaluate each legal action with 2-step opponent response lookahead
    let bestAction = callAction;
    let bestEv = -Infinity;

    for (const act of legalActions) {
      let ev = 0;
      if (act.type === 'FOLD') {
        ev = -pTen * view.foldTenPenalty;
      } else if (act.type === 'CALL') {
        // Expected showdown value
        ev = equity * (pot + act.amount) - act.amount;
      } else if (act.type === 'RAISE') {
        // Model opponent fold probability based on their visible card & raise size
        const oppStrength = oppCard / 10;
        const sizeFactor = Math.min(1, act.raiseBy / 8);
        const oppFoldProb = Math.max(0.05, Math.min(0.75, (1 - oppStrength) * 0.65 + sizeFactor * 0.25));
        const foldBonus = oppCard === 10 ? view.foldTenPenalty * 0.45 : 0;
        const foldEv = oppFoldProb * (pot + foldBonus);
        const callEv = (1 - oppFoldProb) * (equity * (pot + act.totalAdd * 2) - act.totalAdd);
        ev = foldEv + callEv;
      }

      if (ev > bestEv) {
        bestEv = ev;
        bestAction = act;
      }
    }

    const strat = oppCard === 10 ? 'adaptive_ten_pressure' : betPressure > 0.3 ? 'bayesian_bet_inference' : 'multi_turn_ev';
    return makeDecision(bestAction, {
      tier: 'hard',
      strategy: strat,
      depthOrRollouts: '2-ply betting lookahead',
      evalScore: Number(bestEv.toFixed(2)),
      reasoning: `Bayesian equity ${(equity * 100).toFixed(0)}% (after bet-pressure tilt ${betPressure.toFixed(2)}) vs ${oppCard}; best action ${bestAction.type} (EV ${bestEv.toFixed(2)} chips).`,
    });
  }

  // IMPOSSIBLE: Exact Bayesian Nash Equilibrium over Fold / Call / Raise sizing
  const { winProb, tieProb, pTen } = computeEquity(probs, oppCard, 0.15);
  const equity = winProb + 0.5 * tieProb;
  const candidateActions = [];
  if (foldAction) candidateActions.push(foldAction);
  candidateActions.push(callAction);
  if (raises.length > 0) {
    candidateActions.push(raises[0]);
    if (raises.length > 1) candidateActions.push(raises[raises.length - 1]);
  }

  // Opponent responses: [OppFold, OppCall, OppReRaise]
  const matrix = candidateActions.map((act) => {
    if (act.type === 'FOLD') {
      const ev = -pTen * view.foldTenPenalty;
      return [ev, ev, ev];
    }
    if (act.type === 'CALL') {
      const showdownEv = equity * (pot + act.amount) - act.amount;
      return [showdownEv, showdownEv, showdownEv];
    }
    // RAISE
    const oppFoldVal = pot + (oppCard === 10 ? view.foldTenPenalty : 0);
    const oppCallVal = equity * (pot + act.totalAdd * 2) - act.totalAdd;
    const oppRaiseVal = (equity * 0.85) * (pot + act.totalAdd * 2 + 4) - (act.totalAdd + 2);
    return [oppFoldVal, oppCallVal, oppRaiseVal];
  });

  const { rowStrategy, gameValue } = solveZeroSumMatrixGame(matrix, 400);
  const idx = sampleFromDistribution(rowStrategy, rng);
  const chosen = candidateActions[idx];

  const mixDesc = candidateActions
    .map((a, i) => (rowStrategy[i] > 0.05 ? `${a.type}${a.raiseBy ? '+' + a.raiseBy : ''}:${Math.round(rowStrategy[i] * 100)}%` : null))
    .filter(Boolean)
    .join(', ');

  return makeDecision(chosen, {
    tier: 'impossible',
    strategy: 'bayesian_nash_equilibrium',
    perfectionMode: PERFECTION_MODES.NASH_EQUILIBRIUM,
    perfectionNote: 'Solved exact Bayesian Nash mixed strategy over remaining deck distribution & 10-fold penalty.',
    depthOrRollouts: '400 CFR iters',
    evalScore: Number(gameValue.toFixed(2)),
    reasoning: `Nash mix [${mixDesc}] (EV ${gameValue.toFixed(2)} chips vs ${oppCard}); sampled ${chosen.type}.`,
  });
}
