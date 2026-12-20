import { makeDecision, PERFECTION_MODES } from '../framework.js';
import { findAllHaps } from '../../games/gyulHap.js';
import { pickRandom } from '../../core/rng.js';

export function chooseGyulHapAction(view, legalActions, rng, difficulty) {
  const allHaps = findAllHaps(view.cards).map((h) => h.join(','));
  const remaining = allHaps.filter((h) => !view.foundHaps.includes(h));

  if (difficulty === 'easy') {
    if (remaining.length > 0 && rng() < 0.40) {
      const pick = pickRandom(remaining, rng).split(',').map(Number);
      return makeDecision({ type: 'HAP', indices: pick }, {
        tier: 'easy',
        strategy: 'casual_spot',
        depthOrRollouts: 0,
        reasoning: 'Spotted a valid Hap casually.',
      });
    }
    if (rng() < 0.25) {
      const wrong = legalActions.filter((a) => a.type === 'HAP');
      if (wrong.length > 0) {
        return makeDecision(pickRandom(wrong, rng), {
          tier: 'easy',
          strategy: 'random_guess',
          depthOrRollouts: 0,
          reasoning: 'Guessed a random 3-card combination.',
        });
      }
    }
    return makeDecision({ type: 'PASS' }, {
      tier: 'easy',
      strategy: 'pass',
      depthOrRollouts: 0,
      reasoning: 'Could not spot a Hap; passed turn.',
    });
  }

  if (difficulty === 'medium') {
    // Dongmin's 4-step heuristic with ~68% per-triple recall & occasional premature Gyul
    const spotted = remaining.filter(() => rng() < 0.68);
    if (spotted.length > 0) {
      const pick = spotted[0].split(',').map(Number);
      return makeDecision({ type: 'HAP', indices: pick }, {
        tier: 'medium',
        strategy: 'meta_dongmin_4step',
        depthOrRollouts: 0,
        reasoning: `Scanned by attribute groups (Dongmin's 4-step meta) and called Hap [${pick.map((i) => i + 1).join(',')}].`,
      });
    }
    if ((remaining.length === 0 && rng() < 0.65) || (remaining.length === 1 && rng() < 0.22)) {
      return makeDecision({ type: 'GYUL' }, {
        tier: 'medium',
        strategy: 'meta_call_gyul',
        depthOrRollouts: 0,
        reasoning: 'No Haps spotted in scan; called Gyul!',
      });
    }
    return makeDecision({ type: 'PASS' }, {
      tier: 'medium',
      strategy: 'meta_cautious_pass',
      depthOrRollouts: 0,
      reasoning: 'Unsure if Haps remain; passed.',
    });
  }

  if (difficulty === 'hard') {
    // Hard: Strong tournament player — 88% Hap spot rate, cautious 82% Gyul verification (hesitates once on 18% of 0-remaining boards)
    if (remaining.length === 0) {
      if (rng() < 0.78) {
        return makeDecision({ type: 'GYUL' }, {
          tier: 'hard',
          strategy: 'verified_gyul_claim',
          depthOrRollouts: '84 triples scan',
          evalScore: 3,
          reasoning: 'Scanned triples and called Gyul! (+3 pts).',
        });
      }
      return makeDecision({ type: 'PASS' }, {
        tier: 'hard',
        strategy: 'gyul_double_check_pass',
        depthOrRollouts: '84 triples scan',
        reasoning: 'Double-checking all-different triples before risking −1 on Gyul.',
      });
    }
    if (rng() < 0.88) {
      const pick = remaining[0].split(',').map(Number);
      return makeDecision({ type: 'HAP', indices: pick }, {
        tier: 'hard',
        strategy: 'systematic_attribute_scan',
        depthOrRollouts: '84 triples scan',
        evalScore: 1,
        reasoning: `Found valid Hap [${pick.map((i) => i + 1).join(',')}].`,
      });
    }
    return makeDecision({ type: 'PASS' }, {
      tier: 'hard',
      strategy: 'time_pressure_pass',
      depthOrRollouts: '84 triples scan',
      reasoning: 'Missed final cross-attribute triple under turn clock; passed safely.',
    });
  }

  // IMPOSSIBLE: Exact Zero-Error Constraint Solver over all C(9,3)=84 triples in GF(3)^4!
  if (remaining.length === 0) {
    return makeDecision({ type: 'GYUL' }, {
      tier: 'impossible',
      strategy: 'exact_gf3_gyul_claim',
      perfectionMode: PERFECTION_MODES.EXACT_SOLVER,
      perfectionNote: 'Exact zero-error GF(3)^4 vector check over all C(9,3)=84 triples.',
      depthOrRollouts: '84 triples exact',
      evalScore: 3,
      reasoning: 'Proved 0 Haps remain across all 84 triples; claimed immediate Gyul! (+3 pts).',
    });
  }

  const pick = remaining[0].split(',').map(Number);
  return makeDecision({ type: 'HAP', indices: pick }, {
    tier: 'impossible',
    strategy: 'exact_gf3_constraint_solver',
    perfectionMode: PERFECTION_MODES.EXACT_SOLVER,
    perfectionNote: 'Exact zero-error GF(3)^4 vector check over all C(9,3)=84 triples.',
    depthOrRollouts: '84 triples exact',
    evalScore: 1,
    reasoning: `Exact solver found ${remaining.length} remaining Hap(s); claimed [${pick.map((i) => i + 1).join(',')}] (+1 pt).`,
  });
}
