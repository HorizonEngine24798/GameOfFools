import { chooseEasyRandom, makeDecision, PERFECTION_MODES } from '../framework.js';
import { pickRandom } from '../../core/rng.js';

export function chooseSamePictureNumberHuntAction(view, legalActions, rng, difficulty) {
  if (view.subPhase === 'ack_miss') {
    return makeDecision({ type: 'CLEAR_MISS' }, { tier: difficulty, strategy: 'ack_miss', reasoning: 'Observed revealed pair.' });
  }

  if (difficulty === 'easy') {
    return chooseEasyRandom(legalActions, rng, 'Same Picture Hunt');
  }

  // Reconstruct memory from public flip history + currently open firstPick
  const recall = difficulty === 'medium' ? 0.68 : difficulty === 'hard' ? 0.92 : 1.0;
  const knownBySymbol = new Map(); // symbolId -> Set<tileIndex>
  const seenIndices = new Set();

  for (const h of view.history) {
    for (let k = 0; k < 2; k++) {
      const idx = h.indices[k];
      const symId = h.items[k].id;
      seenIndices.add(idx);
      if (view.matched[idx]) continue;
      if (recall >= 1.0 || rng() <= recall) {
        if (!knownBySymbol.has(symId)) knownBySymbol.set(symId, new Set());
        knownBySymbol.get(symId).add(idx);
      }
    }
  }

  if (view.firstPick !== null && view.visibleTiles[view.firstPick]) {
    const idx = view.firstPick;
    const symId = view.visibleTiles[idx].id;
    seenIndices.add(idx);
    if (!knownBySymbol.has(symId)) knownBySymbol.set(symId, new Set());
    knownBySymbol.get(symId).add(idx);
  }

  // Subphase: PICK_SECOND
  if (view.subPhase === 'pick_second') {
    const firstIdx = view.firstPick;
    const firstSym = view.visibleTiles[firstIdx]?.id;
    const knownSet = knownBySymbol.get(firstSym);
    if (knownSet) {
      for (const idx of knownSet) {
        if (idx !== firstIdx && !view.matched[idx]) {
          return makeDecision({ type: 'FLIP_SECOND', index: idx }, {
            tier: difficulty,
            strategy: difficulty === 'impossible' ? 'exact_twin_match' : 'memory_pair_match',
            perfectionMode: difficulty === 'impossible' ? PERFECTION_MODES.EXACT_SOLVER : null,
            evalScore: 1,
            reasoning: `Matched flipped tile ${String.fromCharCode(65+firstIdx)} with remembered twin ${String.fromCharCode(65+idx)}!`,
          });
        }
      }
    }

    // Optimal Concentration Theory (Hard & Impossible): flip a STRICTLY UNSEEN tile so we don't waste info on a known non-matching singleton!
    if (difficulty === 'hard' || difficulty === 'impossible') {
      const unseenActs = legalActions.filter((a) => !seenIndices.has(a.index));
      if (unseenActs.length > 0) {
        const pick = unseenActs[0];
        return makeDecision(pick, {
          tier: difficulty,
          strategy: 'optimal_unseen_second_flip',
          perfectionMode: difficulty === 'impossible' ? PERFECTION_MODES.EXACT_SOLVER : null,
          reasoning: 'Twin unknown; flipped strictly unseen tile to maximize information & lucky-pair probability.',
        });
      }
    }
    return makeDecision(pickRandom(legalActions, rng), {
      tier: difficulty,
      strategy: 'meta_random_second',
      reasoning: 'Twin not in memory; guessed remaining tile.',
    });
  }

  // Subphase: PICK_FIRST
  // 1. Check if any complete pair is already known in memory!
  for (const [, set] of knownBySymbol.entries()) {
    const avail = Array.from(set).filter((idx) => !view.matched[idx]);
    if (avail.length >= 2) {
      return makeDecision({ type: 'FLIP_FIRST', index: avail[0] }, {
        tier: difficulty,
        strategy: 'claim_known_pair_first',
        perfectionMode: difficulty === 'impossible' ? PERFECTION_MODES.EXACT_SOLVER : null,
        evalScore: 1,
        reasoning: `Known pair (${String.fromCharCode(65+avail[0])}, ${String.fromCharCode(65+avail[1])}) in memory; flipping first half.`,
      });
    }
  }

  // 2. Optimal Concentration Policy (Hard & Impossible): ALWAYS open a strictly unseen tile on FLIP_FIRST!
  // Why? If you flip a known singleton first, you have 0% chance of knowing its twin! If you flip an unseen tile first,
  // it might match one of the singletons already in memory, letting you score immediately on FLIP_SECOND!
  if (difficulty === 'hard' || difficulty === 'impossible') {
    const unseenActs = legalActions.filter((a) => !seenIndices.has(a.index));
    if (unseenActs.length > 0) {
      const pick = difficulty === 'impossible' ? unseenActs[0] : pickRandom(unseenActs, rng);
      return makeDecision(pick, {
        tier: difficulty,
        strategy: 'gale_shapley_unseen_lead',
        perfectionMode: difficulty === 'impossible' ? PERFECTION_MODES.EXACT_SOLVER : null,
        depthOrRollouts: '2-step optimal policy',
        reasoning: `No full pair known; led strictly unseen tile ${String.fromCharCode(65+pick.index)} so a singleton match can be completed on flip 2!`,
      });
    }
  }

  return makeDecision(pickRandom(legalActions, rng), {
    tier: 'medium',
    strategy: 'meta_explore_first',
    reasoning: 'Explored face-down tile.',
  });
}
