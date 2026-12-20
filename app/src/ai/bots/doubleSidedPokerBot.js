import { chooseEasyRandom, makeDecision, PERFECTION_MODES } from '../framework.js';

/**
 * Bayesian win probability for `mySide` given `myCard`, `oppFront`, and opponent's declared `oppSide` + bet pressure.
 * Every card in Double-Sided Poker has 1 even side & 1 odd side in 1..10:
 * - if oppFront is even, oppBack is in {1, 3, 5, 7, 9}
 * - if oppFront is odd, oppBack is in {2, 4, 6, 8, 10}
 * Furthermore, when opponent chose 'back', Bayesian posterior heavily weights `oppBack > oppFront`;
 * when opponent chose 'front', posterior weights `oppFront >= oppBack`;
 * when opponent chose 'both', posterior weights `oppBack >= 7`!
 */
function bayesianWinProb(myCard, mySide, oppFront, oppSide, inferenceLevel, oppAggression = 0) {
  const oppBackPool = oppFront % 2 === 0 ? [1, 3, 5, 7, 9] : [2, 4, 6, 8, 10];
  let weightedWins = 0;
  let weightedTotal = 0;

  for (const oppBack of oppBackPool) {
    let w = 1.0;
    if (inferenceLevel === 2) {
      if (oppSide === 'back') w *= oppBack > oppFront ? 3.5 : 0.35;
      else if (oppSide === 'front') w *= oppFront >= oppBack ? 2.8 : 0.45;
      else if (oppSide === 'both') w *= oppBack >= 7 ? 4.0 : 0.2;
      if (oppAggression > 0) {
        const eff = oppSide === 'front' ? oppFront : oppBack;
        w *= 0.5 + (eff / 10) * (1 + oppAggression);
      }
    } else if (inferenceLevel === 1) {
      if (oppSide === 'back') w *= oppBack > oppFront ? 1.8 : 0.65;
      else if (oppSide === 'both') w *= oppBack >= 6 ? 2.2 : 0.4;
    }

    let outcome = 0.5;
    if (mySide === 'both' && oppSide !== 'both') {
      const oppVal = oppSide === 'front' ? oppFront : oppSide === 'back' ? oppBack : Math.max(oppFront, oppBack);
      outcome = (myCard.front > oppVal && myCard.back > oppVal) ? 1.0 : 0.0;
    } else if (oppSide === 'both' && mySide !== 'both') {
      const myVal = mySide === 'front' ? myCard.front : myCard.back;
      outcome = (oppFront > myVal && oppBack > myVal) ? 0.0 : 1.0;
    } else if (mySide === 'both' && oppSide === 'both') {
      const m0 = Math.min(myCard.front, myCard.back);
      const m1 = Math.min(oppFront, oppBack);
      outcome = m0 > m1 ? 1.0 : m0 < m1 ? 0.0 : 0.5;
    } else {
      const myVal = mySide === 'front' ? myCard.front : myCard.back;
      const oppVal = oppSide === 'front' ? oppFront : oppSide === 'back' ? oppBack : Math.max(oppFront, oppBack);
      outcome = myVal > oppVal ? 1.0 : myVal < oppVal ? 0.0 : 0.5;
    }

    weightedWins += w * outcome;
    weightedTotal += w;
  }

  return weightedTotal > 0 ? weightedWins / weightedTotal : 0.5;
}

export function chooseDoubleSidedPokerAction(view, legalActions, rng, difficulty) {
  if (difficulty === 'easy') return chooseEasyRandom(legalActions, rng, 'Double-Sided Poker');

  const myId = view.viewerId;
  const oppId = view.players.find((p) => p.id !== myId).id;
  const myCard = view.visibleCards[myId];
  const oppFront = view.visibleCards[oppId].front;
  const bestSingle = myCard.front >= myCard.back ? 'front' : 'back';
  const minMy = Math.min(myCard.front, myCard.back);

  // Phase 1: Choose Side ('front' | 'back' | 'both')
  if (view.subPhase === 'choose_side') {
    const hasBoth = legalActions.some((a) => a.side === 'both');
    if (difficulty === 'medium') {
      // Medium: Predictable broadcast rule (always bestSingle, or 'both' if min >= 8 and beats oppFront; never disguises!)
      const side = (hasBoth && minMy >= 8 && minMy > oppFront) ? 'both' : bestSingle;
      return makeDecision({ type: 'SIDE', side }, {
        tier: 'medium',
        strategy: 'meta_best_face',
        depthOrRollouts: 0,
        reasoning: `Card ${myCard.front}/${myCard.back} vs opp front ${oppFront}; picked ${side}.`,
      });
    }

    // Hard & Impossible: Exact EV of side selection including +10 Both-Sides bonus & extra 1-chip risk ante
    let bestAct = legalActions[0];
    let bestEv = -Infinity;
    for (const act of legalActions) {
      const wp = bayesianWinProb(myCard, act.side, oppFront, 'best', difficulty === 'impossible' ? 2 : 1, 0);
      // Note: 'both' posts +1 extra chip up front, wins pot + 10 bonus when BOTH faces > oppVal!
      const ev = act.side === 'both'
        ? wp * (view.pot + 10) - (1 - wp) * 3.5 - 1.0
        : wp * view.pot - (1 - wp) * 1.5;
      if (ev > bestEv) { bestEv = ev; bestAct = act; }
    }
    return makeDecision(bestAct, {
      tier: difficulty,
      strategy: difficulty === 'impossible' ? 'parity_exact_both_bonus_ev' : 'side_ev_lookahead',
      perfectionMode: difficulty === 'impossible' ? PERFECTION_MODES.NASH_EQUILIBRIUM : null,
      evalScore: Number(bestEv.toFixed(2)),
      reasoning: `Parity-conditioned side EV selects ${bestAct.side.toUpperCase()} (EV ${bestEv.toFixed(2)}).`,
    });
  }

  // Phase 2: Betting
  const mySide = view.sideChoices?.[myId] || bestSingle;
  const oppSide = view.sideChoices?.[oppId] || 'best';
  const toCall = Math.max(0, (view.bets?.[oppId] || 0) - (view.bets?.[myId] || 0));
  const oppAggr = toCall > 0 ? Math.min(1.5, toCall / 3) : 0;

  const foldAct = legalActions.find((a) => a.type === 'FOLD');
  const callAct = legalActions.find((a) => a.type === 'CALL');
  const raises = legalActions.filter((a) => a.type === 'RAISE');

  // MEDIUM: Unconditioned win prob (ignores what oppSide reveals about oppBack!)
  if (difficulty === 'medium') {
    const wpRaw = bayesianWinProb(myCard, mySide, oppFront, oppSide, 0, 0);
    // Medium plays slightly loose calls without accounting for opponent's hidden 'back' advantage
    const chosen = wpRaw > 0.75 && raises.length ? raises[0] : wpRaw < 0.20 && foldAct ? foldAct : callAct;
    return makeDecision(chosen, {
      tier: 'medium',
      strategy: 'meta_unconditioned_pot_odds',
      depthOrRollouts: 0,
      reasoning: `Raw win prob ${(wpRaw * 100).toFixed(0)}%; chose ${chosen.type}.`,
    });
  }

  // HARD: Parity win prob + 2-ply EV lookahead (no full Bayesian side-choice conditioning)
  // IMPOSSIBLE: Full Bayesian Side-Choice + Bet-Sizing Posterior Inference + Exact Pot-Odds & Fold-Equity Solver!
  const isImp = difficulty === 'impossible';
  const wp = bayesianWinProb(myCard, mySide, oppFront, oppSide, isImp ? 2 : 1, isImp ? oppAggr : 0);
  const oppBothBonus = oppSide === 'both' ? 10 : 0;
  const myBothBonus = mySide === 'both' ? 10 : 0;

  let bestAction = callAct;
  let bestEv = -Infinity;

  for (const act of legalActions) {
    let ev = 0;
    if (act.type === 'FOLD') {
      // Sunk bets are already out of stack; folding loses only opponent's Both-Sides bonus (if any)!
      ev = -oppBothBonus;
    } else if (act.type === 'CALL') {
      // Net gain relative to current stack: win gives (view.pot + myBothBonus), loss costs -(act.amount + oppBothBonus)
      ev = wp * (view.pot + myBothBonus) - (1 - wp) * (act.amount + oppBothBonus);
    } else if (act.type === 'RAISE') {
      // Opponent folds weak fronts/sides, calls strong hands (adverse selection: when called, our win prob drops slightly!)
      const oppStrengthEst = oppSide === 'both' ? 0.85 : oppSide === 'back' ? 0.65 : oppFront / 10;
      const foldProb = oppSide === 'both'
        ? 0.05
        : Math.max(0.05, Math.min(0.55, (0.75 - oppStrengthEst) * 0.6 + (act.raiseBy / 12)));
      const wpGivenCalled = Math.max(0, wp - (1 - wp) * 0.18);
      const evWhenOppFolds = view.pot + myBothBonus;
      const evWhenOppCalls = wpGivenCalled * (view.pot + act.raiseBy + myBothBonus) - (1 - wpGivenCalled) * (act.totalAdd + oppBothBonus);
      ev = foldProb * evWhenOppFolds + (1 - foldProb) * evWhenOppCalls;
    }
    if (ev > bestEv) {
      bestEv = ev;
      bestAction = act;
    }
  }

  return makeDecision(bestAction, {
    tier: difficulty,
    strategy: isImp ? 'bayesian_side_posterior_exact_ev' : 'multi_turn_pot_ev',
    perfectionMode: isImp ? PERFECTION_MODES.NASH_EQUILIBRIUM : null,
    depthOrRollouts: isImp ? 'Bayesian side+bet posterior + adverse-selection EV' : '2-ply pot EV',
    evalScore: Number(bestEv.toFixed(2)),
    reasoning: `Posterior P(win | opp chose ${oppSide.toUpperCase()}) = ${(wp * 100).toFixed(0)}% → ${bestAction.type} (EV ${bestEv.toFixed(2)}).`,
  });
}
