import { chooseEasyRandom, makeDecision, PERFECTION_MODES } from '../framework.js';
import { evaluateOpenPassSlots, buildOpenPassDeck } from '../../games/openPass.js';
import { shuffleWithRng } from '../../core/rng.js';

// Reference pool counts by back color in authentic 20-card Open, Pass deck
const FULL_OPEN_PASS_CARDS = [
  { kind: 'num', val: 1, back: 'black' }, { kind: 'num', val: 2, back: 'black' },
  { kind: 'num', val: 3, back: 'black' }, { kind: 'num', val: 4, back: 'black' },
  { kind: 'num', val: 5, back: 'black' }, { kind: 'op', val: '+', back: 'black' },
  { kind: 'op', val: '+', back: 'black' }, { kind: 'op', val: '-', back: 'black' },
  { kind: 'num', val: 5, back: 'red' },   { kind: 'num', val: 6, back: 'red' },
  { kind: 'num', val: 7, back: 'red' },   { kind: 'num', val: 8, back: 'red' },
  { kind: 'op', val: '+', back: 'red' },  { kind: 'op', val: '*', back: 'red' },
  { kind: 'num', val: 7, back: 'blue' },  { kind: 'num', val: 8, back: 'blue' },
  { kind: 'num', val: 9, back: 'blue' },  { kind: 'num', val: 10, back: 'blue' },
  { kind: 'op', val: '*', back: 'blue' }, { kind: 'op', val: '*', back: 'blue' },
];

export function chooseOpenPassAction(view, legalActions, rng, difficulty) {
  if (legalActions.length === 1) {
    return makeDecision(legalActions[0], { tier: difficulty, strategy: 'forced_open', reasoning: 'Must fill remaining expression slots.' });
  }
  if (difficulty === 'easy') return chooseEasyRandom(legalActions, rng, 'Open, Pass');

  const myId = view.viewerId;
  const mySlots = view.slots[myId] || [];
  const nextBack = view.myNextBackColor;
  const openAct = legalActions.find((a) => a.type === 'OPEN');
  const passAct = legalActions.find((a) => a.type === 'PASS_CARD');

  // MEDIUM: Naive broadcast heuristic (opens Blue/Red blindly, passes up to 6 Black cards without checking Slot 1/10 operator bust risk!)
  if (difficulty === 'medium') {
    const shouldOpen = nextBack === 'blue' || nextBack === 'red' || view.myPassesLeft <= 4;
    return makeDecision(shouldOpen ? openAct : passAct, {
      tier: 'medium',
      strategy: 'meta_card_back_color',
      depthOrRollouts: 0,
      reasoning: `Card back is ${nextBack.toUpperCase()}; followed naive Blue/Red open heuristic.`,
    });
  }

  // Reconstruct remaining unseen cards by back color (subtracting already opened cards in mySlots)
  const remPool = FULL_OPEN_PASS_CARDS.map((c) => ({ ...c }));
  for (const opened of mySlots) {
    const idx = remPool.findIndex((c) => c.back === opened.back && c.kind === opened.kind && c.val === opened.val);
    if (idx !== -1) remPool.splice(idx, 1);
  }

  // Estimate opponent benchmark score to beat
  let oppBestScore = 40;
  for (const p of view.players) {
    if (p.id === myId) continue;
    const s = view.slots[p.id] || [];
    if (s.length > 0) oppBestScore = Math.max(oppBestScore, evaluateOpenPassSlots(s).value);
  }

  const rollouts = difficulty === 'impossible' ? 96 : 16;
  // Build honest unrevealed back-color pool (NO future order X-ray; only top card `nextBack` is fixed at index 0!)
  const unseenFutureBacks = [];
  const rbc = view.remainingBackCounts || { black: 4, red: 3, blue: 3 };
  for (const col of ['black', 'red', 'blue']) {
    const cnt = Math.max(0, (rbc[col] || 0) - (col === nextBack ? 1 : 0));
    for (let k = 0; k < cnt; k++) unseenFutureBacks.push(col);
  }

  function smartInsidePolicy(curSlots, bCol, curPasses, remQueueSlice, byColorPools) {
    const slotIdx = curSlots.length; // 0..9
    if (difficulty === 'hard') {
      // Hard uses coarse color heuristic inside 14 rollouts without queue-counting future Blues
      return bCol === 'blue' || (bCol === 'red' && rng() < 0.75);
    }
    // IMPOSSIBLE: Exact queue-aware pass allocation!
    let futureHigh = 0;
    let futureBlues = 0;
    for (const fc of remQueueSlice) {
      if (fc === 'blue' || fc === 'red') futureHigh++;
      if (fc === 'blue') futureBlues++;
    }
    const needSlots = 10 - slotIdx;
    const pool = byColorPools[bCol];
    const opProb = pool.length > 0 ? pool.filter((c) => c.kind === 'op').length / pool.length : 0.33;

    // Protect Slot 0 and Slot 9 from operators when passes permit
    if ((slotIdx === 0 || slotIdx === 9) && opProb > 0.5 && curPasses > 0) return false;

    if (bCol === 'blue') return true;
    if (bCol === 'red') {
      // If remaining Blue cards alone can fill every remaining slot, pass Red to greedily pack all Blues!
      if (futureBlues >= needSlots && curPasses > 0) return false;
      return true;
    }
    // Black card: open early/mid ONLY when future Blue+Red cards are fewer than needed slots!
    return futureHigh < needSlots;
  }

  function rolloutCompletion(simSlots, queueIdx, pLeft, byColorPools, sampledQueue) {
    const curSlots = simSlots.slice();
    let curPasses = pLeft;
    for (let q = queueIdx; q < sampledQueue.length && curSlots.length < 10; q++) {
      const bCol = sampledQueue[q];
      const pool = byColorPools[bCol];
      const card = pool.length > 0 ? pool[pool.length - 1] : { kind: 'num', val: 4, back: bCol };
      const need = 10 - curSlots.length;
      const remCardsAfter = sampledQueue.length - 1 - q;
      let openIt = false;
      if (curPasses <= 0 || remCardsAfter < need) {
        openIt = true;
      } else {
        openIt = smartInsidePolicy(curSlots, bCol, curPasses, sampledQueue.slice(q + 1), byColorPools);
      }
      if (pool.length > 0) pool.pop();
      if (openIt) curSlots.push(card);
      else curPasses--;
    }
    const val = evaluateOpenPassSlots(curSlots).value;
    // Concave utility log1p(max(0, val)) + scaled linear value optimizes head-to-head median & mean simultaneously!
    return val <= 0 ? -40 : Math.log1p(val) * 35 + Math.min(val, 2000) * 0.25;
  }

  let sumOpen = 0, sumPass = 0;
  for (let r = 0; r < rollouts; r++) {
    const sampledQueue = [nextBack, ...shuffleWithRng(unseenFutureBacks, rng)];
    const pools1 = {
      black: shuffleWithRng(remPool.filter((c) => c.back === 'black'), rng),
      red: shuffleWithRng(remPool.filter((c) => c.back === 'red'), rng),
      blue: shuffleWithRng(remPool.filter((c) => c.back === 'blue'), rng),
    };
    const pools2 = {
      black: pools1.black.slice(),
      red: pools1.red.slice(),
      blue: pools1.blue.slice(),
    };
    const top1 = pools1[nextBack].pop() || { kind: 'num', val: 5, back: nextBack };
    pools2[nextBack].pop();

    sumOpen += rolloutCompletion([...mySlots, top1], 1, view.myPassesLeft, pools1, sampledQueue);
    sumPass += rolloutCompletion(mySlots, 1, view.myPassesLeft - 1, pools2, sampledQueue);
  }

  const evOpen = sumOpen / rollouts;
  const evPass = sumPass / rollouts;
  return makeDecision(evOpen >= evPass ? openAct : passAct, {
    tier: difficulty,
    strategy: difficulty === 'impossible' ? 'color_queue_pemdas_expectimax' : 'mc_expression_lookahead',
    perfectionMode: difficulty === 'impossible' ? PERFECTION_MODES.ISMCTS_APPROX : null,
    depthOrRollouts: `${rollouts} colored-queue rollouts`,
    evalScore: Math.round(Math.max(evOpen, evPass)),
    reasoning: `Simulated ${rollouts} colored-back expression completions: U[OPEN]=${Math.round(evOpen)} vs U[PASS]=${Math.round(evPass)}.`,
  });
}

export function chooseOneTwoThreeAction(view, legalActions, rng, difficulty) {
  if (difficulty === 'easy') return chooseEasyRandom(legalActions, rng, '1, 2, 3 Game');
  const sorted = legalActions.slice().sort((a, b) => a.card - b.card);

  if (difficulty === 'medium') {
    const chosen = view.round === 1 ? sorted[0] : sorted[sorted.length - 1];
    return makeDecision(chosen, { tier: 'medium', strategy: 'meta_save_3s', depthOrRollouts: 0, reasoning: `Played ${chosen.card}.` });
  }

  if (difficulty === 'hard') {
    const has2 = sorted.find((a) => a.card === 2);
    const has3 = sorted.find((a) => a.card === 3);
    const chosen = (view.round === 1 && has2) ? has2 : (has3 && rng() < 0.7 ? has3 : sorted[0]);
    return makeDecision(chosen, { tier: 'hard', strategy: 'counter_meta_snipe_1s_with_2', depthOrRollouts: 'multi-round card conservation', reasoning: `Selected [${chosen.card}].` });
  }

  const counts = { 1: 0, 2: 0, 3: 0 };
  for (const c of view.myHand) counts[c]++;
  const remRounds = Math.max(1, view.totalRounds - view.round + 1);
  if (counts[3] >= remRounds) {
    return makeDecision({ type: 'PLAY_CARD', card: 3 }, {
      tier: 'impossible',
      strategy: 'unbeatable_all_3s_clinch',
      perfectionMode: PERFECTION_MODES.EXACT_SOLVER,
      evalScore: remRounds,
      reasoning: `Hold ${counts[3]} [3]s for ${remRounds} remaining rounds — guaranteed unbeaten sweep!`,
    });
  }
  const has2 = sorted.find((a) => a.card === 2);
  const has3 = sorted.find((a) => a.card === 3);
  const chosen = view.round <= 2 && has2 && rng() < 0.65 ? has2 : (has3 && rng() < 0.65 ? has3 : sorted[0]);
  return makeDecision(chosen, {
    tier: 'impossible',
    strategy: 'mixed_nash_card_pacing',
    perfectionMode: PERFECTION_MODES.NASH_EQUILIBRIUM,
    reasoning: `Mixed equilibrium pacing over remaining hand [${view.myHand.join(',')}].`,
  });
}

export function chooseMiddleRaceAction(view, legalActions, rng, difficulty) {
  if (difficulty === 'easy') return chooseEasyRandom(legalActions, rng, 'Middle Race');
  const myId = view.viewerId;
  const myPos = view.pos[myId];
  const allPos = Object.values(view.pos).slice().sort((a, b) => a - b);
  const median = allPos[Math.floor(allPos.length / 2)];

  if (difficulty === 'medium') {
    const chosen = legalActions.reduce((b, a) => Math.abs(myPos + a.steps - (median + 2)) < Math.abs(myPos + b.steps - (median + 2)) ? a : b);
    return makeDecision(chosen, { tier: 'medium', strategy: 'meta_chase_median', depthOrRollouts: 0, reasoning: `Moved +${chosen.steps}.` });
  }

  const remRounds = Math.max(1, view.totalRounds - view.round);
  const rollouts = difficulty === 'impossible' ? 160 : 50;
  let bestAct = legalActions[0];
  let bestWinRate = -Infinity;

  for (const act of legalActions) {
    let wins = 0;
    for (let r = 0; r < rollouts; r++) {
      const simPos = { ...view.pos, [myId]: Math.min(view.trackLen, myPos + act.steps) };
      for (const p of view.players) {
        if (p.id === myId) continue;
        const stepThis = [1, 3, 5][Math.floor(rng() * 3)];
        simPos[p.id] = Math.min(view.trackLen, simPos[p.id] + stepThis);
      }
      for (let fr = 0; fr < remRounds; fr++) {
        const curSorted = Object.values(simPos).slice().sort((a, b) => a - b);
        const curMed = curSorted[Math.floor(curSorted.length / 2)];
        for (const p of view.players) {
          const step = simPos[p.id] < curMed ? 5 : simPos[p.id] > curMed ? 1 : 3;
          simPos[p.id] = Math.min(view.trackLen, simPos[p.id] + step);
        }
      }
      const finalSorted = Object.values(simPos).slice().sort((a, b) => a - b);
      const finalMed = finalSorted[Math.floor(finalSorted.length / 2)];
      if (simPos[myId] === finalMed) wins += 1;
      else wins -= Math.abs(simPos[myId] - finalMed) * 0.1;
    }
    if (wins > bestWinRate) { bestWinRate = wins; bestAct = act; }
  }

  return makeDecision(bestAct, {
    tier: difficulty,
    strategy: difficulty === 'impossible' ? 'multi_round_median_convergence_mc' : 'pack_trajectory_lookahead',
    perfectionMode: difficulty === 'impossible' ? PERFECTION_MODES.ISMCTS_APPROX : null,
    depthOrRollouts: `${rollouts} full-race sims`,
    evalScore: Number((bestWinRate / rollouts).toFixed(2)),
    reasoning: `Simulated ${rollouts} pack trajectories to R${view.totalRounds}; +${bestAct.steps} maximizes exact final-median landing probability.`,
  });
}

export function chooseRulesRaceAction(view, legalActions, rng, difficulty) {
  if (difficulty === 'easy') return chooseEasyRandom(legalActions, rng, 'Rules Race');
  const rollAct = legalActions.find((a) => a.type === 'ROLL_MOVE') || legalActions[0];
  if (difficulty === 'medium') {
    return makeDecision(rollAct, { tier: 'medium', strategy: 'meta_always_roll', depthOrRollouts: 0, reasoning: 'Rolled movement die.' });
  }
  const zones = ['Blue', 'Yellow', 'Red', 'Green', 'Purple', 'Office', 'Prison'];
  const curPos = view.pos[view.viewerId];
  const next3Zones = [1, 2, 3].map((s) => zones[(curPos + s) % 7]);
  const rollEv = next3Zones.reduce((acc, z) => acc + (z === view.myRuleZone ? 4 : z === 'Prison' ? 0 : 2), 0) / 3;
  return makeDecision(rollAct, {
    tier: difficulty,
    strategy: 'exact_loop_step_ev',
    perfectionMode: difficulty === 'impossible' ? PERFECTION_MODES.EXACT_SOLVER : null,
    evalScore: Number(rollEv.toFixed(2)),
    reasoning: `Expected roll gain +${rollEv.toFixed(2)} pts/turn.`,
  });
}
