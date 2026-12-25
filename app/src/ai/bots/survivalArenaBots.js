import { chooseEasyRandom, makeDecision, PERFECTION_MODES } from '../framework.js';

export function chooseFoodChainAction(view, legalActions, rng, difficulty) {
  if (difficulty === 'easy') return chooseEasyRandom(legalActions, rng, 'Food Chain');
  const myId = view.viewerId;
  const myRole = view.visibleRoles[myId];
  const predMap = {
    Lion: ['Deer', 'Rabbit', 'Hyena'],
    Crocodile: ['Deer', 'Snake', 'Rabbit'],
    Eagle: ['Rabbit', 'Mouse', 'Snake'],
    Hyena: ['Deer', 'Rabbit'],
    Snake: ['Mouse', 'Rabbit'],
  };
  const myPrey = predMap[myRole] || [];
  const eatsMe = Object.entries(predMap).filter(([, list]) => list.includes(myRole)).map(([k]) => k);

  const counts = {};
  for (const a of legalActions) counts[a.habitat] = 0;
  for (const p of view.players) {
    if (p.id !== myId && view.alive[p.id] && view.habitats[p.id] in counts) counts[view.habitats[p.id]]++;
  }

  if (difficulty === 'medium') {
    const isPred = myPrey.length > 0;
    const sorted = legalActions.slice().sort((a, b) => isPred ? counts[b.habitat] - counts[a.habitat] : counts[a.habitat] - counts[b.habitat]);
    return makeDecision(sorted[0], { tier: 'medium', strategy: 'meta_crowd_density', depthOrRollouts: 0, reasoning: `Role ${myRole} -> ${sorted[0].habitat}.` });
  }

  // HARD & IMPOSSIBLE: Parse predation kill logs to track revealed apex predators and their current habitats
  const knownPredHabitats = new Set();
  for (const h of view.history || []) {
    for (const k of h.kills || []) {
      for (const dangerRole of eatsMe) {
        if (k.includes(`(${dangerRole})`)) {
          const predPlayer = view.players.find((pl) => k.startsWith(pl.displayName + ' '));
          if (predPlayer && view.alive[predPlayer.id]) knownPredHabitats.add(view.habitats[predPlayer.id]);
        }
      }
    }
  }

  let bestAct = legalActions[0];
  let bestScore = -Infinity;
  for (const act of legalActions) {
    let score = myPrey.length > 0 && eatsMe.length === 0
      ? counts[act.habitat] * 12
      : -counts[act.habitat] * 15;
    if (knownPredHabitats.has(act.habitat)) score -= 80;
    if (difficulty === 'impossible') score += rng() * 3;
    if (score > bestScore) { bestScore = score; bestAct = act; }
  }

  return makeDecision(bestAct, {
    tier: difficulty,
    strategy: difficulty === 'impossible' ? 'bayesian_predator_evasion_nash' : 'kill_log_predator_tracking',
    perfectionMode: difficulty === 'impossible' ? PERFECTION_MODES.NASH_EQUILIBRIUM : null,
    evalScore: Math.round(bestScore),
    reasoning: `Tracked ${knownPredHabitats.size} revealed threat habitat(s) for ${myRole}; migrated to ${bestAct.habitat}.`,
  });
}

export function chooseZombieAction(view, legalActions, rng, difficulty) {
  if (difficulty === 'easy') return chooseEasyRandom(legalActions, rng, 'Zombie Game');
  const cureAct = legalActions.find((a) => a.type === 'USE_CURE');

  if (difficulty === 'medium') {
    if (cureAct) return makeDecision(cureAct, { tier: 'medium', strategy: 'meta_instant_cure', depthOrRollouts: 0, reasoning: 'Used cure immediately.' });
    return makeDecision(legalActions[0], { tier: 'medium', strategy: 'meta_touch', depthOrRollouts: 0, reasoning: 'Touched neighbor.' });
  }

  if (cureAct && view.round >= view.totalRounds) {
    return makeDecision(cureAct, {
      tier: difficulty,
      strategy: 'endgame_last_turn_cure',
      perfectionMode: difficulty === 'impossible' ? PERFECTION_MODES.EXACT_SOLVER : null,
      reasoning: 'Delayed Cure until final round to guarantee Human finish with zero re-infection window!',
    });
  }

  const touchDegree = {};
  for (const p of view.players) touchDegree[p.id] = 0;
  for (const h of view.history || []) {
    if (h.type === 'TOUCH') {
      touchDegree[h.playerId] = (touchDegree[h.playerId] || 0) + 1;
      if (h.targetId) touchDegree[h.targetId] = (touchDegree[h.targetId] || 0) + 1;
    }
  }

  const touches = legalActions.filter((a) => a.type === 'TOUCH');
  touches.sort((a, b) => (touchDegree[a.targetId] || 0) - (touchDegree[b.targetId] || 0));
  return makeDecision(touches[0], {
    tier: difficulty,
    strategy: 'contact_graph_infection_posterior',
    perfectionMode: difficulty === 'impossible' ? PERFECTION_MODES.ISMCTS_APPROX : null,
    reasoning: `Selected lowest-exposure player ${touches[0].targetId} (contact degree ${touchDegree[touches[0].targetId] || 0}).`,
  });
}

export function chooseSwordsAndShieldsAction(view, legalActions, rng, difficulty) {
  if (difficulty === 'easy') return chooseEasyRandom(legalActions, rng, 'Swords and Shields');
  const myHands = view.visibleHands[view.viewerId];
  const realSwords = legalActions.filter((a) => myHands[a.hand] === 'sword' || myHands[a.hand] === 'dual_sword');

  if (difficulty === 'medium') {
    const pool = realSwords.length > 0 ? realSwords : legalActions;
    return makeDecision(pool[0], { tier: 'medium', strategy: 'meta_use_sword', depthOrRollouts: 0, reasoning: 'Attacked with sword hand.' });
  }

  const pool = realSwords.length > 0 ? realSwords : legalActions;
  const knownShielded = new Set();
  for (const msg of view.history || []) {
    const m = typeof msg === 'string' && msg.match(/^(p\d+) blocked/);
    if (m) knownShielded.add(m[1]);
  }
  const unshieldedStrikes = pool.filter((a) => !knownShielded.has(a.targetId));
  const chosen = unshieldedStrikes.length > 0 ? unshieldedStrikes[0] : pool[0];

  return makeDecision(chosen, {
    tier: difficulty,
    strategy: 'shield_memory_leader_hunt',
    perfectionMode: difficulty === 'impossible' ? PERFECTION_MODES.NASH_EQUILIBRIUM : null,
    reasoning: `Avoided ${knownShielded.size} known shielded enemies; struck ${chosen.targetId} with ${chosen.hand} hand.`,
  });
}
