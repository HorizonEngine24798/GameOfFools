import { createRng, shuffleWithRng } from '../core/rng.js';

const Q_COLORS = ['red', 'blue', 'green', 'yellow'];

function buildQuattroDeck(rng) {
  const d = [];
  for (const color of Q_COLORS) {
    for (let num = 1; num <= 10; num++) d.push({ color, num });
  }
  return shuffleWithRng(d, rng);
}

export function isQuattro(hand) {
  const colors = new Set(hand.map((c) => c.color));
  const numbers = new Set(hand.map((c) => c.num));
  return hand.length === 4 && colors.size === 4 && numbers.size === 4;
}

export function quattroScore(hand) {
  if (!isQuattro(hand)) return 0;
  return hand.reduce((s, c) => s + c.num, 0);
}

export const quattroGame = {
  id: 'quattro',
  name: 'Quattro',
  minPlayers: 2,
  maxPlayers: 2,
  defaultConfig: { rounds: 4 },

  createInitialState(players, seed, config = {}) {
    const rng = createRng(seed);
    const deck = buildQuattroDeck(rng);
    const hands = {};
    for (const p of players) hands[p.id] = [deck.pop(), deck.pop(), deck.pop(), deck.pop()];
    const pool = [deck.pop(), deck.pop(), deck.pop(), deck.pop()];
    return {
      gameId: this.id,
      players: players.map((p) => ({ ...p })),
      deck,
      hands,
      pool,
      round: 1,
      totalRounds: config.rounds ?? 4,
      turnPlayerId: players[0].id,
      phase: 'playing',
      history: [],
    };
  },

  getLegalActions(state, playerId) {
    if (state.phase !== 'playing' || state.turnPlayerId !== playerId) return [];
    const actions = [{ type: 'KEEP' }];
    for (let h = 0; h < 4; h++) {
      for (let p = 0; p < state.pool.length; p++) {
        actions.push({ type: 'SWAP', handIdx: h, poolIdx: p });
      }
    }
    return actions;
  },

  applyAction(state, playerId, action) {
    if (state.phase !== 'playing' || state.turnPlayerId !== playerId) throw new Error('Not your turn');
    const oppId = state.players.find((p) => p.id !== playerId).id;
    const hands = { ...state.hands, [playerId]: state.hands[playerId].slice() };
    const pool = state.pool.slice();

    let logEntry = { playerId, type: action.type };
    if (action.type === 'SWAP') {
      const dropped = hands[playerId][action.handIdx];
      const took = pool[action.poolIdx];
      hands[playerId][action.handIdx] = took;
      pool[action.poolIdx] = dropped;
      logEntry = { playerId, type: 'SWAP', took, dropped };
    }

    const nextRound = playerId === state.players[1].id ? state.round + 1 : state.round;
    const finished = nextRound > state.totalRounds;
    return {
      nextState: {
        ...state,
        hands,
        pool,
        round: finished ? state.totalRounds : nextRound,
        turnPlayerId: finished ? null : oppId,
        phase: finished ? 'finished' : 'playing',
        history: [...state.history, logEntry],
      },
      events: [{ type: action.type, playerId }],
    };
  },

  getPlayerView(state, viewerId) {
    const visibleHands = {};
    for (const p of state.players) {
      visibleHands[p.id] = p.id === viewerId || state.phase === 'finished' ? state.hands[p.id] : null;
    }
    return {
      gameId: state.gameId,
      viewerId,
      players: state.players,
      round: state.round,
      totalRounds: state.totalRounds,
      pool: state.pool,
      visibleHands,
      history: state.history.slice(),
      turnPlayerId: state.turnPlayerId,
      phase: state.phase,
    };
  },

  isTerminal(state) { return state.phase === 'finished'; },

  getResults(state) {
    if (state.phase !== 'finished') return null;
    const [p0, p1] = state.players;
    const s0 = quattroScore(state.hands[p0.id]);
    const s1 = quattroScore(state.hands[p1.id]);
    const winners = s0 > s1 ? [p0.id] : s1 > s0 ? [p1.id] : [p0.id, p1.id];
    return { winners, scores: { [p0.id]: s0, [p1.id]: s1 }, isDraw: s0 === s1 };
  },
};
