import { chooseEasyRandom, makeDecision, PERFECTION_MODES } from '../framework.js';
import { shuffleWithRng } from '../../core/rng.js';

export function chooseSeedPokerAction(view, legalActions, rng, difficulty) {
  if (difficulty === 'easy') return chooseEasyRandom(legalActions, rng, 'Seed Poker');
  const myId = view.viewerId;
  const myCard = view.visibleCards[myId];

  const seen = new Set([myCard, ...view.seeds, ...(view.trash || [])]);
  const unseen = [];
  for (let v = 1; v <= 15; v++) if (!seen.has(v)) unseen.push(v);

  // MEDIUM: 1-step Broadcast Meta (Keep <=4 or >=12, simple sum >= 16 bet, 0 simulation)
  if (difficulty === 'medium') {
    if (view.subPhase === 'card_phase') {
      const keep = myCard <= 4 || myCard >= 12;
      return makeDecision({ type: keep ? 'KEEP' : 'CHANGE' }, { tier: 'medium', strategy: 'meta_keep_extremes', depthOrRollouts: 0, reasoning: `Card ${myCard}.` });
    }
    const maxSeed = Math.max(...view.seeds);
    const est = myCard <= 5 ? myCard + maxSeed : myCard + view.seeds[0];
    const betAct = legalActions.find((a) => a.type === 'BET');
    const foldAct = legalActions.find((a) => a.type === 'FOLD');
    return makeDecision(est >= 17 || !foldAct ? betAct : foldAct, { tier: 'medium', strategy: 'meta_seed_sum', depthOrRollouts: 0, reasoning: `Est=${est}.` });
  }

  // HARD & IMPOSSIBLE: Accurate Multi-Player Rank-Inversion Monte Carlo!
  // Properly excludes myId when iterating opponents, and models opponents folding weak middle hands!
  const activeOpps = view.players.filter((p) => p.id !== myId && !view.folded?.[p.id]);
  const rollouts = difficulty === 'impossible' ? 240 : 70;

  function simulateNetEv(cardVal, extraSeed = false, assumeRationalOpps = false) {
    let winEquivalents = 0;
    let avgPotGain = 0;
    const betAmt = 3;

    for (let r = 0; r < rollouts; r++) {
      const shuf = shuffleWithRng(unseen, rng);
      let ptr = 0;
      const cVal = cardVal === null ? shuf[ptr++] : cardVal;
      const simSeeds = view.seeds.slice();
      if (extraSeed && ptr < shuf.length) {
        simSeeds.push(shuf[ptr++]);
        if (simSeeds.length > 3) { simSeeds.sort((a, b) => a - b); simSeeds.shift(); }
      }

      const contenders = [{ id: myId, c: cVal }];
      let simPot = view.pot + betAmt;
      for (let i = 0; i < activeOpps.length; i++) {
        let oc = shuf[ptr++];
        // Rational opponents changed weak mid cards 6..10 in card_phase and fold weak showdown cards!
        if (assumeRationalOpps && oc >= 7 && oc <= 10 && ptr < shuf.length && rng() < 0.6) {
          oc = shuf[ptr++];
        }
        const oppFolds = assumeRationalOpps && view.subPhase === 'bet_phase' && oc >= 7 && oc <= 10 && Math.max(...simSeeds) < 11 && rng() < 0.7;
        if (!oppFolds) {
          contenders.push({ id: activeOpps[i].id, c: oc });
          if (view.subPhase === 'bet_phase' && i >= view.players.findIndex((p) => p.id === myId)) {
            simPot += betAmt;
          }
        }
      }

      contenders.sort((a, b) => a.c - b.c);
      const descSeeds = simSeeds.slice().sort((a, b) => b - a);
      let bestTot = -1, winners = [];
      contenders.forEach((entry, idx) => {
        const tot = entry.c + (descSeeds[idx] || 0);
        if (tot > bestTot) { bestTot = tot; winners = [entry.id]; }
        else if (tot === bestTot) winners.push(entry.id);
      });

      if (winners.includes(myId)) {
        const share = 1 / winners.length;
        winEquivalents += share;
        avgPotGain += simPot * share - betAmt;
      } else {
        avgPotGain -= betAmt;
      }
    }
    return { winProb: winEquivalents / rollouts, netBetEv: avgPotGain / rollouts };
  }

  const rational = difficulty === 'impossible';
  if (view.subPhase === 'card_phase') {
    const keepRes = simulateNetEv(myCard, true, rational);
    const changeRes = simulateNetEv(null, false, rational);
    const chooseKeep = keepRes.netBetEv >= changeRes.netBetEv;
    return makeDecision({ type: chooseKeep ? 'KEEP' : 'CHANGE' }, {
      tier: difficulty,
      strategy: rational ? 'rational_field_seed_inversion_mc' : 'lookahead_seed_sim',
      perfectionMode: rational ? PERFECTION_MODES.ISMCTS_APPROX : null,
      depthOrRollouts: `${rollouts} showdowns`,
      evalScore: Number(Math.max(keepRes.netBetEv, changeRes.netBetEv).toFixed(2)),
      reasoning: `Keep(${myCard}) EV=${keepRes.netBetEv.toFixed(2)} vs Change EV=${changeRes.netBetEv.toFixed(2)}.`,
    });
  }

  const { winProb, netBetEv } = simulateNetEv(myCard, false, rational);
  const betAct = legalActions.find((a) => a.type === 'BET');
  const foldAct = legalActions.find((a) => a.type === 'FOLD');
  // Since FOLD yields 0 additional chip delta (ante is sunk), BET is optimal iff netBetEv > 0!
  const chosen = netBetEv > 0 || !foldAct ? betAct : foldAct;

  return makeDecision(chosen, {
    tier: difficulty,
    strategy: rational ? 'exact_sunk_ante_bet_ev' : 'multiway_seed_ev',
    perfectionMode: rational ? PERFECTION_MODES.ISMCTS_APPROX : null,
    depthOrRollouts: `${rollouts} showdowns`,
    evalScore: Number(Math.max(0, netBetEv).toFixed(2)),
    reasoning: `P(win)=${(winProb*100).toFixed(0)}%, net Bet EV=${netBetEv.toFixed(2)} chips vs Fold=0 → ${chosen.type}.`,
  });
}
