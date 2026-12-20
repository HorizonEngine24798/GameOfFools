import { createRng } from '../core/rng.js';

// 19-cell hex grid (3-4-5-4-3) straight-line triples along all 3 hex axes
export const HEX_LINES = [
  [0,1,2],[3,4,5],[4,5,6],[7,8,9],[8,9,10],[9,10,11],[12,13,14],[13,14,15],[16,17,18],
  [0,3,7],[1,4,8],[4,8,12],[2,5,9],[5,9,13],[9,13,16],[6,10,14],[10,14,17],[11,15,18],
  [2,6,11],[1,5,10],[5,10,15],[0,4,9],[4,9,14],[9,14,18],[3,8,13],[8,13,17],[7,12,16],
];

export function normalizeLine(indices) {
  return indices.slice().sort((a, b) => a - b).join(',');
}

function pickTargetWithSolutions(digits, rng, excludeTargets = new Set()) {
  const counts = new Map();
  for (const l of HEX_LINES) {
    const s = digits[l[0]] + digits[l[1]] + digits[l[2]];
    counts.set(s, (counts.get(s) || 0) + 1);
  }
  const candidates = Array.from(counts.entries())
    .filter(([s, c]) => c >= 2 && !excludeTargets.has(s))
    .map(([s]) => s);
  const pool = candidates.length > 0 ? candidates : Array.from(counts.keys());
  return pool[Math.floor(rng() * pool.length)];
}

export const hexagonGame = {
  id: 'hexagon',
  name: 'Hexagon',
  minPlayers: 2,
  maxPlayers: 2,
  defaultConfig: { rounds: 5, memorizeSeconds: 45 },

  createInitialState(players, seed, config = {}) {
    const rng = createRng(seed);
    const digits = Array.from({ length: 19 }, () => 1 + Math.floor(rng() * 9));
    const targetSum = pickTargetWithSolutions(digits, rng);
    const scores = {};
    const memorizedReady = {};
    for (const p of players) {
      scores[p.id] = 0;
      memorizedReady[p.id] = false;
    }

    return {
      gameId: this.id,
      seed,
      rngStep: 0,
      players: players.map((p) => ({ ...p })),
      digits, // STRICTLY HIDDEN during 'answering' phase!
      memorizeSeconds: config.memorizeSeconds ?? 45,
      subPhase: 'memorize', // 'memorize' -> 'answering'
      memorizedReady,
      targetSum,
      usedTargets: [targetSum],
      foundLines: [],
      consecutivePasses: 0,
      scores,
      round: 1,
      totalRounds: config.rounds ?? 5,
      turnPlayerId: players[0].id,
      phase: 'playing',
      history: [],
    };
  },

  getLegalActions(state, playerId) {
    if (state.phase !== 'playing' || state.turnPlayerId !== playerId) return [];
    if (state.subPhase === 'memorize') {
      return [{ type: 'FINISH_MEMORIZE' }];
    }
    const acts = [{ type: 'PASS' }];
    for (const line of HEX_LINES) {
      const key = normalizeLine(line);
      if (!state.foundLines.includes(key)) {
        acts.push({ type: 'SUBMIT_LINE', indices: line.slice() });
      }
    }
    return acts;
  },

  applyAction(state, playerId, action) {
    if (state.phase !== 'playing' || state.turnPlayerId !== playerId) throw new Error('Not your turn');
    const oppId = state.players.find((p) => p.id !== playerId).id;

    if (state.subPhase === 'memorize') {
      if (action.type !== 'FINISH_MEMORIZE') throw new Error('Must finish memorization first');
      const ready = { ...state.memorizedReady, [playerId]: true };
      const allReady = state.players.every((p) => ready[p.id]);
      return {
        nextState: {
          ...state,
          memorizedReady: ready,
          subPhase: allReady ? 'answering' : 'memorize',
          turnPlayerId: allReady ? state.players[0].id : oppId,
        },
        events: [{ type: 'MEMORIZE_READY', playerId, allReady }],
      };
    }

    const scores = { ...state.scores };
    let foundLines = state.foundLines.slice();
    let consecutivePasses = state.consecutivePasses;
    let logMsg = '';
    const pName = state.players.find((p) => p.id === playerId)?.displayName || playerId;

    if (action.type === 'SUBMIT_LINE') {
      const sorted = action.indices.slice().sort((a, b) => a - b);
      const key = sorted.join(',');
      const isValidAxis = HEX_LINES.some((l) => normalizeLine(l) === key);
      const sum = isValidAxis ? state.digits[sorted[0]] + state.digits[sorted[1]] + state.digits[sorted[2]] : -1;
      const letters = sorted.map((i) => String.fromCharCode(65 + i)).join('-');

      if (isValidAxis && sum === state.targetSum && !foundLines.includes(key)) {
        scores[playerId] += 1;
        foundLines.push(key);
        consecutivePasses = 0;
        logMsg = `R${state.round}: ${pName} found valid line ${letters} = ${state.targetSum} (+1 pt)`;
      } else {
        scores[playerId] -= 1;
        consecutivePasses = 0;
        logMsg = `R${state.round}: ${pName} missed on ${letters} (−1 pt)`;
      }
    } else if (action.type === 'PASS') {
      consecutivePasses += 1;
      logMsg = `R${state.round}: ${pName} passed.`;
    } else {
      throw new Error('Invalid action');
    }

    // Check if all valid triples for current targetSum are found or both players passed
    const totalValidForTarget = HEX_LINES.filter(
      (l) => state.digits[l[0]] + state.digits[l[1]] + state.digits[l[2]] === state.targetSum
    ).length;
    const roundComplete = consecutivePasses >= 2 || foundLines.length >= totalValidForTarget;

    if (!roundComplete) {
      return {
        nextState: {
          ...state,
          scores,
          foundLines,
          consecutivePasses,
          turnPlayerId: oppId,
          history: [...state.history, logMsg],
        },
        events: [{ type: action.type, playerId }],
      };
    }

    const finished = state.round >= state.totalRounds;
    if (finished) {
      return {
        nextState: {
          ...state,
          scores,
          foundLines,
          turnPlayerId: null,
          phase: 'finished',
          history: [...state.history, logMsg],
        },
        events: [{ type: 'GAME_OVER', scores }],
      };
    }

    const rng = createRng(state.seed + (state.rngStep + 1) * 7907);
    const nextTarget = pickTargetWithSolutions(state.digits, rng, new Set(state.usedTargets));
    return {
      nextState: {
        ...state,
        rngStep: state.rngStep + 1,
        scores,
        round: state.round + 1,
        targetSum: nextTarget,
        usedTargets: [...state.usedTargets, nextTarget],
        foundLines: [],
        consecutivePasses: 0,
        turnPlayerId: oppId,
        history: [...state.history, logMsg, `New Target Sum announced: ${nextTarget}`],
      },
      events: [{ type: 'NEW_TARGET', targetSum: nextTarget }],
    };
  },

  /**
   * CRITICAL: Digits are ONLY visible during 'memorize' or after 'finished'!
   * While 'answering', digits is strictly null so neither UI nor AI can peek!
   */
  getPlayerView(state, viewerId) {
    const showDigits = state.subPhase === 'memorize' || state.phase === 'finished';
    return {
      gameId: state.gameId,
      viewerId,
      boardId: `${state.seed}`,
      players: state.players,
      subPhase: state.subPhase,
      memorizeSeconds: state.memorizeSeconds,
      digits: showDigits ? state.digits.slice() : null,
      targetSum: state.subPhase === 'memorize' ? null : state.targetSum,
      foundLines: state.foundLines.slice(),
      scores: { ...state.scores },
      round: state.round,
      totalRounds: state.totalRounds,
      turnPlayerId: state.turnPlayerId,
      phase: state.phase,
      history: state.history.slice(-8),
    };
  },

  isTerminal(state) { return state.phase === 'finished'; },

  getResults(state) {
    if (state.phase !== 'finished') return null;
    const [p0, p1] = state.players;
    const s0 = state.scores[p0.id], s1 = state.scores[p1.id];
    const winners = s0 > s1 ? [p0.id] : s1 > s0 ? [p1.id] : [p0.id, p1.id];
    return { winners, scores: { ...state.scores }, isDraw: s0 === s1 };
  },
};
