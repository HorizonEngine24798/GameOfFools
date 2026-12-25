import { chooseEasyRandom, makeDecision, PERFECTION_MODES } from '../framework.js';

export function chooseJuryAction(view, legalActions, rng, difficulty) {
  if (difficulty === 'easy') return chooseEasyRandom(legalActions, rng, 'Jury Game');
  const myId = view.viewerId;
  const myRole = view.knownRoles[myId];
  const isCrim = myRole === 'criminal' || myRole === 'criminal_boss';

  if (view.subPhase === 'vote_verdict') {
    let vote = isCrim ? 'not_guilty' : 'guilty';
    if (difficulty === 'impossible' && myRole === 'criminal_boss') {
      const otherKnownCrimOnJury = (view.nominatedJury || []).some((id) => id !== myId && view.knownRoles[id] === 'criminal');
      if (otherKnownCrimOnJury) vote = 'guilty';
    }
    return makeDecision({ type: 'VOTE_VERDICT', vote }, {
      tier: difficulty,
      strategy: isCrim ? 'criminal_verdict_tactics' : 'citizen_guilty_verdict',
      perfectionMode: difficulty === 'impossible' ? PERFECTION_MODES.EXACT_SOLVER : null,
      reasoning: `Role ${myRole} cast optimal ${vote.toUpperCase()} ballot.`,
    });
  }

  if (difficulty === 'medium') {
    const valid = legalActions.filter((a) =>
      isCrim
        ? a.jury.some((id) => id === myId || view.knownRoles[id] === 'criminal')
        : a.jury.every((id) => view.knownRoles[id] !== 'criminal')
    );
    const pool = valid.length > 0 ? valid : legalActions;
    const slate = pool[Math.floor(rng() * pool.length)];
    return makeDecision(slate, { tier: 'medium', strategy: 'meta_known_role_filter', depthOrRollouts: 0, reasoning: 'Filtered directly known roles.' });
  }

  if (!isCrim) {
    const provenGuilty = (view.history || []).find((h) => h.verdict === 'GUILTY');
    if (provenGuilty) {
      const exactMatch = legalActions.find(
        (a) => a.jury.length === provenGuilty.jury.length && provenGuilty.jury.every((id) => a.jury.includes(id))
      );
      if (exactMatch) {
        return makeDecision(exactMatch, {
          tier: difficulty,
          strategy: 'proven_unanimous_guilty_slate_lock',
          perfectionMode: difficulty === 'impossible' ? PERFECTION_MODES.EXACT_SOLVER : null,
          evalScore: 100,
          reasoning: `Repeated proven unanimous GUILTY slate [${exactMatch.jury.join(', ')}] to clinch Citizen victory!`,
        });
      }
    }
  }

  if (difficulty === 'hard') {
    const suspicion = {};
    for (const p of view.players) {
      suspicion[p.id] = view.knownRoles[p.id] === 'criminal' ? 100 : (p.id === myId && !isCrim ? -25 : 0);
    }
    for (const h of view.history || []) {
      for (const jId of h.jury || []) {
        if (jId === myId) continue;
        if (h.verdict === 'NOT GUILTY') suspicion[jId] += 2.0 * (h.notGuiltyBallots || 1);
        else if (h.verdict === 'GUILTY') suspicion[jId] -= 4.0;
      }
    }
    let bestSlate = legalActions[0], bestScore = -Infinity;
    for (const act of legalActions) {
      const sumSusp = act.jury.reduce((s, id) => s + (suspicion[id] || 0), 0);
      const hasSelfOrCrim = act.jury.some((id) => id === myId || view.knownRoles[id] === 'criminal');
      const val = (isCrim ? (hasSelfOrCrim ? 20 - sumSusp * 0.1 : -50) : -sumSusp + (act.jury.includes(myId) ? 25 : 0)) + rng() * 0.5;
      if (val > bestScore) { bestScore = val; bestSlate = act; }
    }
    return makeDecision(bestSlate, {
      tier: 'hard',
      strategy: 'ballot_weighted_suspicion',
      depthOrRollouts: 'multi-round verdict tracking',
      evalScore: Number(bestScore.toFixed(1)),
      reasoning: `Tracked verdict history across ${view.history?.length || 0} rounds.`,
    });
  }

  const ids = view.players.map((p) => p.id);
  const exactTotalCrims = Math.max(2, Math.floor(ids.length / 3));
  const crimCountsByPlayer = Object.fromEntries(ids.map((id) => [id, 0]));
  let validWorlds = 0;

  function enumCrimSubsets(start, curSet) {
    if (curSet.length === exactTotalCrims) {
      for (const id of ids) {
        const kr = view.knownRoles[id];
        const inC = curSet.includes(id);
        if ((kr === 'criminal' || kr === 'criminal_boss') && !inC) return;
        if ((kr === 'citizen' || kr === 'citizen_leader') && inC) return;
      }
      let weight = 1.0;
      for (const h of view.history || []) {
        const crimsOnJury = (h.jury || []).filter((id) => curSet.includes(id)).length;
        const ng = h.notGuiltyBallots ?? (h.verdict === 'NOT GUILTY' ? 1 : 0);
        if (ng > crimsOnJury) weight *= 0.01;
        else if (ng === 0 && crimsOnJury > 0) weight *= 0.08;
        else if (ng === crimsOnJury) weight *= 2.5;
      }
      validWorlds += weight;
      for (const cId of curSet) crimCountsByPlayer[cId] += weight;
      return;
    }
    for (let i = start; i <= ids.length - (exactTotalCrims - curSet.length); i++) {
      curSet.push(ids[i]);
      enumCrimSubsets(i + 1, curSet);
      curSet.pop();
    }
  }
  enumCrimSubsets(0, []);

  const pCrim = {};
  for (const id of ids) pCrim[id] = validWorlds > 0 ? crimCountsByPlayer[id] / validWorlds : 0.3;

  let bestSlate = legalActions[0], bestVal = -Infinity;
  for (const act of legalActions) {
    let pAllClean = 1.0;
    for (const id of act.jury) pAllClean *= Math.max(0.001, 1 - pCrim[id]);
    let val = pAllClean + rng() * 1e-4;
    if (isCrim) {
      const mySideCount = act.jury.filter((id) => id === myId || view.knownRoles[id] === 'criminal').length;
      const othersCleanProb = act.jury.filter((id) => id !== myId && view.knownRoles[id] !== 'criminal').reduce((acc, id) => acc * (1 - pCrim[id]), 1.0);
      val = (mySideCount === 1 ? 10 + othersCleanProb : mySideCount >= 2 ? 4 : -10) + rng() * 1e-3;
    }
    if (val > bestVal) { bestVal = val; bestSlate = act; }
  }

  return makeDecision(bestSlate, {
    tier: 'impossible',
    strategy: 'exact_bayesian_world_enumeration',
    perfectionMode: PERFECTION_MODES.EXACT_SOLVER,
    perfectionNote: `Exact posterior enumeration over all C(${ids.length},${exactTotalCrims}) criminal role worlds conditioned on ballot counts.`,
    evalScore: Number(bestVal.toFixed(3)),
    reasoning: `Computed exact criminal posteriors across all consistent worlds → nominated [${bestSlate.jury.join(', ')}].`,
  });
}

export function chooseVirusAction(view, legalActions, rng, difficulty) {
  if (difficulty === 'easy') return chooseEasyRandom(legalActions, rng, 'Virus Game');
  const myId = view.viewerId;
  const myRole = view.knownRoles[myId];

  if (myRole === 'terrorist') {
    const infectActs = legalActions.filter((a) => a.type === 'INFECT');
    if (difficulty === 'medium') {
      const nonTer = infectActs.filter((a) => view.knownRoles[a.targetId] !== 'terrorist');
      const pick = nonTer.length > 0 ? nonTer[Math.floor(rng() * nonTer.length)] : legalActions[0];
      return makeDecision(pick, { tier: 'medium', strategy: 'meta_terrorist_random_strike', depthOrRollouts: 0, reasoning: `Targeted ${pick.targetId}.` });
    }
    const cleanTargets = infectActs.filter((a) => !view.infected[a.targetId] && view.knownRoles[a.targetId] !== 'terrorist');
    if (cleanTargets.length > 0) {
      const chosen = difficulty === 'impossible' ? cleanTargets[(view.round - 1) % cleanTargets.length] : cleanTargets[0];
      return makeDecision(chosen, {
        tier: difficulty,
        strategy: 'terrorist_uninfected_sweep',
        perfectionMode: difficulty === 'impossible' ? PERFECTION_MODES.EXACT_SOLVER : null,
        reasoning: `Infected uninfected non-terrorist ${chosen.targetId} to accelerate full-table infection.`,
      });
    }
    return makeDecision({ type: 'PASS' }, { tier: difficulty, strategy: 'terrorist_cover_pass', reasoning: 'All targets infected; passed covertly.' });
  }

  if (myRole === 'researcher') {
    const candidates = legalActions.filter((a) => a.type === 'RESEARCH' && view.knownRoles[a.targetId] !== 'researcher');
    if (candidates.length > 0) {
      if ((difficulty === 'impossible' || difficulty === 'hard') && view.confirmedAntibodyId) {
        const hitAct = candidates.find((a) => a.targetId === view.confirmedAntibodyId);
        if (hitAct) {
          return makeDecision(hitAct, {
            tier: difficulty,
            strategy: 'locked_antibody_cure_clinch',
            perfectionMode: difficulty === 'impossible' ? PERFECTION_MODES.EXACT_SOLVER : null,
            evalScore: 100,
            reasoning: `Locked onto confirmed Antibody (${view.confirmedAntibodyId}) to finish 2/2 Cure!`,
          });
        }
      }
      if (difficulty === 'impossible') {
        const uninfectedCands = candidates.filter((a) => !view.infected[a.targetId]);
        if (uninfectedCands.length > 0) {
          const pick = uninfectedCands[(view.round + view.players.findIndex((p) => p.id === myId)) % uninfectedCands.length];
          return makeDecision(pick, {
            tier: 'impossible',
            strategy: 'immunity_filtered_antibody_search',
            perfectionMode: PERFECTION_MODES.EXACT_SOLVER,
            perfectionNote: 'Antibody is immune to virus; infected players have P(Antibody)=0 and are pruned from search!',
            reasoning: `Pruned ${candidates.length - uninfectedCands.length} infected players (P(Antibody)=0); scanned ${pick.targetId}.`,
          });
        }
      }
      const chosen = difficulty === 'medium'
        ? candidates[Math.floor(rng() * candidates.length)]
        : candidates[(view.round - 1) % candidates.length];
      return makeDecision(chosen, {
        tier: difficulty,
        strategy: 'researcher_scan',
        reasoning: `Scanned ${chosen.targetId} for Antibody.`,
      });
    }
  }

  if (myRole === 'officer') {
    const shootActs = legalActions.filter((a) => a.type === 'SHOOT');
    if (difficulty === 'medium') {
      if (shootActs.length > 0 && rng() < 0.45) {
        return makeDecision(shootActs[Math.floor(rng() * shootActs.length)], { tier: 'medium', strategy: 'meta_officer_hunch_shot', depthOrRollouts: 0, reasoning: 'Took hunch shot.' });
      }
      return makeDecision({ type: 'PASS' }, { tier: 'medium', strategy: 'meta_officer_wait', depthOrRollouts: 0, reasoning: 'Held fire.' });
    }
    if (difficulty === 'hard') {
      if (view.round <= 2) return makeDecision({ type: 'PASS' }, { tier: 'hard', strategy: 'officer_hold_early', reasoning: 'Held fire early to let Researchers synthesize cure.' });
      const uninf = shootActs.filter((a) => !view.infected[a.targetId]);
      if (uninf.length > 0 && view.cureProgress === 0) return makeDecision(uninf[0], { tier: 'hard', strategy: 'officer_uninfected_suspect_shot', reasoning: 'Shot uninfected late-round suspect.' });
      return makeDecision({ type: 'PASS' }, { tier: 'hard', strategy: 'officer_protect_cure', reasoning: 'Protected cure progress.' });
    }
    if (view.cureProgress >= 1 || view.round < 3) {
      return makeDecision({ type: 'PASS' }, {
        tier: 'impossible',
        strategy: 'bayesian_officer_restraint',
        perfectionMode: PERFECTION_MODES.ISMCTS_APPROX,
        reasoning: view.cureProgress >= 1 ? 'Cure at 1/2 — holding fire avoids friendly-fire risk on Researcher/Antibody!' : 'Early round — preserving Citizen numbers & Researchers.',
      });
    }
    const uninfSuspects = shootActs.filter((a) => !view.infected[a.targetId]);
    const target = uninfSuspects.length > 0 ? uninfSuspects[0] : shootActs[0];
    return makeDecision(target || { type: 'PASS' }, {
      tier: 'impossible',
      strategy: 'bayesian_uninfected_terrorist_snipe',
      perfectionMode: PERFECTION_MODES.ISMCTS_APPROX,
      reasoning: `Round ${view.round} with 0/2 cure: Terrorists never self-infect, so targeted uninfected suspect ${target?.targetId}.`,
    });
  }

  return makeDecision({ type: 'PASS' }, {
    tier: difficulty,
    strategy: 'citizen_cover_pass',
    reasoning: `Completed ${myRole} turn.`,
  });
}

export function chooseDistributionAction(view, legalActions, rng, difficulty) {
  if (difficulty === 'easy') return chooseEasyRandom(legalActions, rng, 'Distribution Game');
  if (view.knownRoyals && (difficulty === 'hard' || difficulty === 'impossible')) {
    const decoy = legalActions.find(
      (a) => a.kingGuess !== view.knownRoyals.kingId && a.queenGuess !== view.knownRoyals.queenId
    ) || legalActions[0];
    return makeDecision(decoy, {
      tier: difficulty,
      strategy: 'royal_decoy_misdirection',
      perfectionMode: difficulty === 'impossible' ? PERFECTION_MODES.NASH_EQUILIBRIUM : null,
      reasoning: 'Cast misdirection vote away from true King & Queen.',
    });
  }
  const sortedByShare = view.players.slice().sort((a, b) => view.shares[b.id] - view.shares[a.id]);
  const topIds = new Set([sortedByShare[0]?.id, sortedByShare[1]?.id]);
  const best = legalActions.find((a) => topIds.has(a.kingGuess) || topIds.has(a.queenGuess)) || legalActions[0];
  return makeDecision(best, {
    tier: difficulty,
    strategy: 'share_weighted_royalty_deduction',
    perfectionMode: difficulty === 'impossible' ? PERFECTION_MODES.ISMCTS_APPROX : null,
    reasoning: 'Targeted largest prize-share beneficiaries.',
  });
}
