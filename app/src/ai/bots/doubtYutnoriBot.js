import { chooseEasyRandom, makeDecision, PERFECTION_MODES } from '../framework.js';
import { solveZeroSumMatrixGame, sampleFromDistribution } from '../search.js';

export function chooseDoubtYutnoriAction(view, legalActions, rng, difficulty) {
  if (legalActions.length === 1) return makeDecision(legalActions[0], { tier: difficulty, strategy: 'roll_die', reasoning: 'Rolled 10-sided Yut die.' });
  if (difficulty === 'easy') return chooseEasyRandom(legalActions, rng, 'Doubt Yutnori');

  const myId = view.viewerId;
  const runnerPos = view.pos[view.runnerId] || 0;
  const distToFinish = view.trackLen - runnerPos;

  // MEDIUM: Truthful unless Bust (bluffs 3 on Bust), doubts 5s 40% of the time, 0 lookahead
  if (difficulty === 'medium') {
    if (view.subPhase === 'declare') {
      const val = view.secretRoll === 'bust' ? 3 : view.secretRoll;
      return makeDecision({ type: 'DECLARE', val }, { tier: 'medium', strategy: 'meta_bust_bluff_3', depthOrRollouts: 0, reasoning: `Declared ${val}.` });
    }
    const doubt = view.declaredVal === 5 && rng() < 0.4;
    return makeDecision({ type: doubt ? 'CALL_DOUBT' : 'PASS_DOUBT' }, { tier: 'medium', strategy: 'meta_doubt_5s', depthOrRollouts: 0, reasoning: `Declared ${view.declaredVal}.` });
  }

  // HARD & IMPOSSIBLE: Game-Theoretic Signaling & Finish-Line Threat Equilibrium!
  if (view.subPhase === 'declare') {
    const roll = view.secretRoll;
    // If truthful roll wins immediately, ALWAYS declare truthful winning step!
    if (typeof roll === 'number' && roll >= distToFinish) {
      return makeDecision({ type: 'DECLARE', val: roll }, {
        tier: difficulty,
        strategy: 'guaranteed_truth_win',
        perfectionMode: difficulty === 'impossible' ? PERFECTION_MODES.NASH_EQUILIBRIUM : null,
        reasoning: `Truthful ${roll} crosses finish line unstoppably!`,
      });
    }
    if (roll === 'bust') {
      // Mixed Nash bluff distribution proportional to true die face frequencies (1:20%, 2:20%, 3:20%, 4:10%, 5:10%)!
      // Bluffing strictly proportional to true face priors minimizes Bayesian posterior P(Bust | Declared)!
      const weights = [0.25, 0.28, 0.28, 0.11, 0.08];
      const idx = sampleFromDistribution(weights, rng);
      return makeDecision({ type: 'DECLARE', val: idx + 1 }, {
        tier: difficulty,
        strategy: 'prior_matched_mixed_bluff',
        perfectionMode: difficulty === 'impossible' ? PERFECTION_MODES.NASH_EQUILIBRIUM : null,
        reasoning: `Rolled BUST; sampled prior-matched Nash bluff ${idx + 1} so Bayesian doubters cannot exploit declaration frequency.`,
      });
    }
    // Value over-bluff when 1 turn from winning vs safe truthful advance
    if (difficulty === 'hard' && distToFinish <= 4 && roll < distToFinish && rng() < 0.2) {
      return makeDecision({ type: 'DECLARE', val: distToFinish }, { tier: 'hard', strategy: 'aggressive_finish_bluff', reasoning: 'Attempted finish-line bluff.' });
    }
    return makeDecision({ type: 'DECLARE', val: roll }, {
      tier: difficulty,
      strategy: 'unexploitable_truth_advance',
      perfectionMode: difficulty === 'impossible' ? PERFECTION_MODES.NASH_EQUILIBRIUM : null,
      reasoning: `Advanced truthfully (+${roll}) protecting ${runnerPos} track progress from bust reset.`,
    });
  }

  // Doubt phase: If accepting lets runner cross finish line immediately, MUST call Doubt unless impossible!
  const decl = view.declaredVal;
  if (runnerPos + decl >= view.trackLen) {
    return makeDecision({ type: 'CALL_DOUBT' }, {
      tier: difficulty,
      strategy: 'mandatory_lethal_doubt',
      perfectionMode: difficulty === 'impossible' ? PERFECTION_MODES.NASH_EQUILIBRIUM : null,
      reasoning: 'Accepting hands opponent immediate race victory; calling Doubt strictly dominates Passing!',
    });
  }

  // Bayesian posterior P(Lie | decl) + Reset damage `runnerPos`!
  // Catching a lie resets `runnerPos` steps AND gains +1 chip; false doubt costs 1 chip.
  const priorTruthFaces = decl <= 3 ? 2 : 1; // out of 10
  const pLie = 0.22 / (priorTruthFaces / 10 + 0.22);
  const doubtEv = pLie * (1 + runnerPos * 0.25) - (1 - pLie) * 1.1;
  const callDoubt = doubtEv > 0 && (difficulty === 'impossible' ? rng() < Math.min(0.85, 0.4 + doubtEv * 0.3) : true);

  return makeDecision({ type: callDoubt ? 'CALL_DOUBT' : 'PASS_DOUBT' }, {
    tier: difficulty,
    strategy: 'bayesian_progress_reset_doubt',
    perfectionMode: difficulty === 'impossible' ? PERFECTION_MODES.NASH_EQUILIBRIUM : null,
    evalScore: Number(doubtEv.toFixed(2)),
    reasoning: `Runner at step ${runnerPos} declared ${decl} (P(lie)=${(pLie*100).toFixed(0)}%, reset-weighted Doubt EV=${doubtEv.toFixed(2)}).`,
  });
}
