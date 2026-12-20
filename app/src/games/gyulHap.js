import { createRng, shuffleWithRng } from '../core/rng.js';

export const SHAPES = ['circle', 'triangle', 'square'];
export const COLORS = ['red', 'blue', 'yellow'];
export const BGS = ['white', 'gray', 'dark'];

export function isValidHap(c1, c2, c3) {
  const check = (k) => {
    const a = c1[k], b = c2[k], c = c3[k];
    return (a === b && b === c) || (a !== b && b !== c && a !== c);
  };
  return check('shape') && check('color') && check('bg');
}

export function findAllHaps(cards) {
  const res = [];
  for (let i = 0; i < cards.length; i++) {
    for (let j = i + 1; j < cards.length; j++) {
      for (let k = j + 1; k < cards.length; k++) {
        if (isValidHap(cards[i], cards[j], cards[k])) {
          res.push([i, j, k]);
        }
      }
    }
  }
  return res;
}

function generateRoundBoard(rng) {
  const all = [];
  for (const shape of SHAPES) {
    for (const color of COLORS) {
      for (const bg of BGS) {
        all.push({ shape, color, bg });
      }
    }
  }
  // Pick 9 cards; ensure 2..6 Haps so rounds are lively
  for (let attempt = 0; attempt < 25; attempt++) {
    const cards = shuffleWithRng(all, rng).slice(0, 9);
    const haps = findAllHaps(cards);
    if (haps.length >= 2 && haps.length <= 6) {
      return { cards, allHaps: haps.map((h) => h.join(',')) };
    }
  }
  const cards = shuffleWithRng(all, rng).slice(0, 9);
  return { cards, allHaps: findAllHaps(cards).map((h) => h.join(',')) };
}

export const gyulHapGame = {
  id: 'gyul_hap',
  name: 'Find a Set (Gyul! Hap!)',
  minPlayers: 2,
  maxPlayers: 2,
  defaultConfig: {
    totalRounds: 6,
  },

  createInitialState(players, seed, config = {}) {
    const rng = createRng(seed);
    const totalRounds = config.totalRounds ?? this.defaultConfig.totalRounds;
    const { cards, allHaps } = generateRoundBoard(rng);
    const scores = {};
    for (const p of players) scores[p.id] = 0;
    const starterIdx = rng() < 0.5 ? 0 : 1;

    return {
      gameId: this.id,
      seed,
      rngStep: 0,
      players: players.map((p) => ({ ...p })),
      round: 1,
      totalRounds,
      cards,
      allHaps, // SECRET count/list!
      foundHaps: [],
      scores,
      consecutivePasses: 0,
      turnPlayerId: players[starterIdx].id,
      phase: 'playing',
      history: [],
    };
  },

  getLegalActions(state, playerId) {
    if (state.phase !== 'playing' || state.turnPlayerId !== playerId) return [];
    const actions = [{ type: 'GYUL' }, { type: 'PASS' }];
    for (let i = 0; i < 9; i++) {
      for (let j = i + 1; j < 9; j++) {
        for (let k = j + 1; k < 9; k++) {
          const key = `${i},${j},${k}`;
          if (!state.foundHaps.includes(key)) {
            actions.push({ type: 'HAP', indices: [i, j, k] });
          }
        }
      }
    }
    return actions;
  },

  applyAction(state, playerId, action) {
    if (state.phase !== 'playing' || state.turnPlayerId !== playerId) {
      throw new Error('Not your turn');
    }
    const oppId = state.players.find((p) => p.id !== playerId).id;
    const scores = { ...state.scores };
    let foundHaps = state.foundHaps.slice();
    let consecutivePasses = state.consecutivePasses;
    let roundEnds = false;
    let delta = 0;

    if (action.type === 'HAP') {
      const sorted = action.indices.slice().sort((a, b) => a - b);
      const key = sorted.join(',');
      if (state.allHaps.includes(key) && !foundHaps.includes(key)) {
        foundHaps.push(key);
        delta = 1;
      } else {
        delta = -1;
      }
      scores[playerId] += delta;
      consecutivePasses = 0;
    } else if (action.type === 'GYUL') {
      const remaining = state.allHaps.filter((h) => !foundHaps.includes(h));
      if (remaining.length === 0) {
        delta = 3;
        roundEnds = true;
      } else {
        delta = -1;
      }
      scores[playerId] += delta;
      consecutivePasses = 0;
    } else if (action.type === 'PASS') {
      consecutivePasses += 1;
      if (consecutivePasses >= 4) roundEnds = true;
    } else {
      throw new Error('Unknown action');
    }

    const logEntry = { round: state.round, playerId, type: action.type, indices: action.indices || null, delta };

    if (!roundEnds) {
      return {
        nextState: {
          ...state,
          scores,
          foundHaps,
          consecutivePasses,
          turnPlayerId: oppId,
          history: [...state.history, logEntry],
        },
        events: [{ type: action.type, playerId, delta }],
      };
    }

    // Advance round or finish
    const finished = state.round >= state.totalRounds;
    if (finished) {
      return {
        nextState: {
          ...state,
          scores,
          foundHaps,
          turnPlayerId: null,
          phase: 'finished',
          history: [...state.history, logEntry],
        },
        events: [{ type: 'GAME_OVER', scores }],
      };
    }

    const rng = createRng(state.seed + (state.rngStep + 1) * 4999);
    const { cards, allHaps } = generateRoundBoard(rng);
    return {
      nextState: {
        ...state,
        rngStep: state.rngStep + 1,
        round: state.round + 1,
        cards,
        allHaps,
        foundHaps: [],
        consecutivePasses: 0,
        scores,
        turnPlayerId: oppId,
        history: [...state.history, logEntry],
      },
      events: [{ type: 'ROUND_END', round: state.round }],
    };
  },

  getPlayerView(state, viewerId) {
    return {
      gameId: state.gameId,
      viewerId,
      players: state.players,
      round: state.round,
      totalRounds: state.totalRounds,
      cards: state.cards,
      foundHaps: state.foundHaps.slice(),
      scores: { ...state.scores },
      turnPlayerId: state.turnPlayerId,
      phase: state.phase,
      history: state.history.slice(-8),
    };
  },

  isTerminal(state) {
    return state.phase === 'finished';
  },

  getResults(state) {
    if (state.phase !== 'finished') return null;
    const [p0, p1] = state.players;
    const s0 = state.scores[p0.id];
    const s1 = state.scores[p1.id];
    const winners = s0 > s1 ? [p0.id] : s1 > s0 ? [p1.id] : [p0.id, p1.id];
    return { winners, scores: { ...state.scores }, isDraw: s0 === s1 };
  },
};
