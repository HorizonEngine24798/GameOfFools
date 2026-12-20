import { pickRandom } from '../core/rng.js';

/**
 * Perfection modes for 'impossible' tier, honestly reporting whether
 * theoretical perfection is mathematically exact or an approximation.
 */
export const PERFECTION_MODES = {
  EXACT_SOLVER: 'exact_solver',
  NASH_EQUILIBRIUM: 'nash_equilibrium',
  DEEP_SEARCH_APPROX: 'deep_search_approx',
  ISMCTS_APPROX: 'ismcts_approx',
};

/**
 * Standardize AI decision output with an inspectable trace.
 * Bots ONLY receive TPlayerView (never raw TState) so they cannot cheat.
 */
export function makeDecision(action, {
  tier,
  strategy,
  perfectionMode = null,
  perfectionNote = null,
  evalScore = null,
  depthOrRollouts = null,
  reasoning = '',
}) {
  return {
    action,
    trace: {
      tier,
      strategy,
      perfectionMode,
      perfectionNote,
      evalScore,
      depthOrRollouts,
      reasoning,
    },
  };
}

/**
 * Near-random Easy baseline shared helper (90% uniform random, 10% slight non-blunder if provided).
 */
export function chooseEasyRandom(legalActions, rng, gameLabel = 'game') {
  const action = pickRandom(legalActions, rng);
  return makeDecision(action, {
    tier: 'easy',
    strategy: 'near_random',
    depthOrRollouts: 0,
    reasoning: `Selected uniformly at random among ${legalActions.length} legal actions in ${gameLabel}.`,
  });
}
