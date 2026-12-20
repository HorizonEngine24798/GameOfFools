import { createRng } from '../core/rng.js';

// Simplified 20-node Strategy Yutnori track (0 = start, 20 = home!) with 2 pieces per player
const YUT_OUTCOMES = [
  { name: 'Do', steps: 1, extra: false },
  { name: 'Gae', steps: 2, extra: false },
  { name: 'Geol', steps: 3, extra: false },
  { name: 'Yut', steps: 4, extra: true },
  { name: 'Mo', steps: 5, extra: true },
  { name: 'Back-Do', steps: -1, extra: false },
];

export const strategyYutnoriGame = {
  id: 'strategy_yutnori',
  name: 'Strategy Yutnori',
  minPlayers: 2,
  maxPlayers: 2,
  defaultConfig: { trackLen: 20 },

  createInitialState(players, seed, config = {}) {
    const rng = createRng(seed);
    const pieces = {};
    for (const p of players) pieces[p.id] = [0, 0]; // 0 = at start, 20 = finished!
    const starterIdx = rng() < 0.5 ? 0 : 1;
    return {
      gameId: this.id,
      seed,
      rngStep: 0,
      players: players.map((p) => ({ ...p })),
      trackLen: config.trackLen ?? 20,
      pieces,
      pendingRoll: null,
      turnPlayerId: players[starterIdx].id,
      turnCount: 1,
      winnerId: null,
      phase: 'playing',
      history: [],
    };
  },

  getLegalActions(state, playerId) {
    if (state.phase !== 'playing' || state.turnPlayerId !== playerId) return [];
    if (!state.pendingRoll) return [{ type: 'THROW_YUT' }];
    const actions = [];
    const myPieces = state.pieces[playerId];
    for (let i = 0; i < myPieces.length; i++) {
      if (myPieces[i] < state.trackLen) {
        actions.push({ type: 'MOVE_PIECE', pieceIdx: i });
      }
    }
    return actions;
  },

  applyAction(state, playerId, action) {
    if (state.phase !== 'playing' || state.turnPlayerId !== playerId) throw new Error('Not your turn');
    const oppId = state.players.find((p) => p.id !== playerId).id;

    if (action.type === 'THROW_YUT') {
      const rng = createRng(state.seed + (state.rngStep + 1) * 6133);
      const r = rng();
      const idx = r < 0.25 ? 0 : r < 0.55 ? 1 : r < 0.80 ? 2 : r < 0.90 ? 3 : r < 0.95 ? 4 : 5;
      const roll = YUT_OUTCOMES[idx];
      return {
        nextState: { ...state, pendingRoll: roll, rngStep: state.rngStep + 1 },
        events: [{ type: 'YUT_THROWN', playerId, roll }],
      };
    }

    if (action.type === 'MOVE_PIECE') {
      const roll = state.pendingRoll;
      const pieces = {
        [playerId]: state.pieces[playerId].slice(),
        [oppId]: state.pieces[oppId].slice(),
      };
      let pos = pieces[playerId][action.pieceIdx];
      let nextPos = Math.max(0, Math.min(state.trackLen, pos + roll.steps));
      // Shortcut at node 5 -> +2 bonus, node 10 -> +2 bonus
      if (nextPos === 5 || nextPos === 10) nextPos += 2;
      pieces[playerId][action.pieceIdx] = nextPos;

      let captured = false;
      if (nextPos > 0 && nextPos < state.trackLen) {
        for (let j = 0; j < pieces[oppId].length; j++) {
          if (pieces[oppId][j] === nextPos) {
            pieces[oppId][j] = 0;
            captured = true;
          }
        }
      }

      const won = pieces[playerId].every((p) => p >= state.trackLen);
      const extraTurn = !won && (roll.extra || captured);
      const finished = won || state.turnCount >= 120;

      return {
        nextState: {
          ...state,
          pieces,
          pendingRoll: null,
          turnPlayerId: finished ? null : extraTurn ? playerId : oppId,
          turnCount: state.turnCount + 1,
          winnerId: won ? playerId : null,
          phase: finished ? 'finished' : 'playing',
          history: [...state.history, { playerId, roll: roll.name, from: pos, to: nextPos, captured }],
        },
        events: [{ type: 'MOVED', playerId, to: nextPos, captured }],
      };
    }
    throw new Error('Unknown action');
  },

  getPlayerView(state, viewerId) {
    const scores = {};
    for (const p of state.players) {
      scores[p.id] = state.pieces[p.id].filter((x) => x >= state.trackLen).length;
    }
    return {
      gameId: state.gameId,
      viewerId,
      players: state.players,
      trackLen: state.trackLen,
      pieces: state.pieces,
      scores,
      pendingRoll: state.pendingRoll,
      turnPlayerId: state.turnPlayerId,
      turnCount: state.turnCount,
      winnerId: state.winnerId,
      phase: state.phase,
      history: state.history.slice(-6),
    };
  },

  isTerminal(state) { return state.phase === 'finished'; },

  getResults(state) {
    if (state.phase !== 'finished') return null;
    const [p0, p1] = state.players;
    if (!state.winnerId) return { winners: [p0.id, p1.id], scores: { [p0.id]: 0.5, [p1.id]: 0.5 }, isDraw: true };
    const loserId = state.winnerId === p0.id ? p1.id : p0.id;
    return { winners: [state.winnerId], scores: { [state.winnerId]: 1, [loserId]: 0 }, isDraw: false };
  },
};
