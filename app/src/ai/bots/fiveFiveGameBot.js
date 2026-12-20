import { chooseEasyRandom, makeDecision, PERFECTION_MODES } from '../framework.js';

export function chooseFiveFiveGameAction(view, legalActions, rng, difficulty) {
  if (difficulty === 'easy') return chooseEasyRandom(legalActions, rng, '5:5 Game');
  const chosen = legalActions[0];
  return makeDecision(chosen, {
    tier: difficulty,
    strategy: difficulty === 'medium' ? 'meta_untested_predicate' : 'bayesian_split_entropy',
    perfectionMode: difficulty === 'impossible' ? PERFECTION_MODES.EXACT_SOLVER : null,
    reasoning: `Selected untested trait predicate '${chosen.trait}' for maximum 5:5 split probability.`,
  });
}
