import { chooseEasyRandom, makeDecision, PERFECTION_MODES } from '../framework.js';
import { HEX_LINES, normalizeLine } from '../../games/hexagon.js';

// Honest per-bot memory bank: ONLY populated during 'memorize' when view.digits is legally visible!
const botMemoryBank = new Map();

const RECALL_BY_TIER = {
  easy: 0.2,
  medium: 0.65,
  hard: 0.88,
  impossible: 1.0,
};

export function chooseHexagonAction(view, legalActions, rng, difficulty) {
  const memKey = `${view.boardId}:${view.viewerId}:${difficulty}`;

  // Phase 1: Memorization phase — digits are legally visible on screen
  if (view.subPhase === 'memorize') {
    if (view.digits) {
      const rate = RECALL_BY_TIER[difficulty] ?? 0.65;
      const snapshot = view.digits.map((d) => (rng() <= rate ? d : null));
      botMemoryBank.set(memKey, snapshot);
      if (botMemoryBank.size > 200) {
        const firstKey = botMemoryBank.keys().next().value;
        botMemoryBank.delete(firstKey);
      }
    }
    return makeDecision({ type: 'FINISH_MEMORIZE' }, {
      tier: difficulty,
      strategy: `memorize_${Math.round((RECALL_BY_TIER[difficulty] ?? 0.65) * 100)}pct`,
      perfectionMode: difficulty === 'impossible' ? PERFECTION_MODES.EXACT_SOLVER : null,
      reasoning: `Memorized hex grid at ${Math.round((RECALL_BY_TIER[difficulty] ?? 0.65) * 100)}% recall fidelity.`,
    });
  }

  // Phase 2: Answering phase — view.digits is strictly null!
  if (difficulty === 'easy') {
    if (rng() < 0.7) return makeDecision({ type: 'PASS' }, { tier: 'easy', strategy: 'near_random_pass', reasoning: 'Forgot numbers; passed.' });
    return chooseEasyRandom(legalActions, rng, 'Hexagon');
  }

  const mem = (botMemoryBank.get(memKey) || Array(19).fill(null)).slice();

  // Hard & Impossible: Algebraic constraint propagation from already-scored lines this round!
  if (difficulty === 'hard' || difficulty === 'impossible') {
    for (const foundKey of view.foundLines) {
      const idx = foundKey.split(',').map(Number);
      const unknownIdx = idx.filter((i) => mem[i] === null);
      if (unknownIdx.length === 1) {
        const knownSum = idx.reduce((s, i) => s + (mem[i] || 0), 0);
        const deduced = view.targetSum - knownSum;
        if (deduced >= 1 && deduced <= 9) mem[unknownIdx[0]] = deduced;
      }
    }
  }

  const submitActions = legalActions.filter((a) => a.type === 'SUBMIT_LINE');

  // 1. Check for 100% verified lines in memory
  for (const act of submitActions) {
    const [a, b, c] = act.indices;
    if (mem[a] !== null && mem[b] !== null && mem[c] !== null) {
      if (mem[a] + mem[b] + mem[c] === view.targetSum) {
        return makeDecision(act, {
          tier: difficulty,
          strategy: difficulty === 'medium' ? 'meta_direct_recall' : 'exact_memory_solver',
          perfectionMode: difficulty === 'impossible' ? PERFECTION_MODES.EXACT_SOLVER : null,
          evalScore: 1,
          reasoning: `Recalled ${String.fromCharCode(65+a)}+${String.fromCharCode(65+b)}+${String.fromCharCode(65+c)} = ${mem[a]}+${mem[b]}+${mem[c]} = ${view.targetSum}.`,
        });
      }
    }
  }

  // 2. Hard multi-turn risk strategy: if trailing in late rounds and 2 of 3 digits are known, check if needed 3rd digit is in [1..9]
  if (difficulty === 'hard') {
    const myId = view.viewerId;
    const oppId = view.players.find((p) => p.id !== myId).id;
    const trailingLate = view.scores[myId] < view.scores[oppId] && view.round >= view.totalRounds - 1;
    if (trailingLate) {
      for (const act of submitActions) {
        const [a, b, c] = act.indices;
        const known = [mem[a], mem[b], mem[c]].filter((x) => x !== null);
        if (known.length === 2) {
          const need = view.targetSum - (known[0] + known[1]);
          if (need >= 3 && need <= 7 && rng() < 0.25) {
            return makeDecision(act, {
              tier: 'hard',
              strategy: 'underdog_2of3_deduction_gamble',
              depthOrRollouts: '2-round score lookahead',
              reasoning: `Trailing late; 2 of 3 cells recalled requiring ${need} ∈ [1..9]. Calculated gamble.`,
            });
          }
        }
      }
    }
  }

  return makeDecision({ type: 'PASS' }, {
    tier: difficulty,
    strategy: 'optimal_pass_no_penalty',
    perfectionMode: difficulty === 'impossible' ? PERFECTION_MODES.EXACT_SOLVER : null,
    reasoning: 'No remaining verified triples for target sum; passed cleanly to avoid −1 penalty.',
  });
}
