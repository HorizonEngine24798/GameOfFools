import { createRng } from '../core/rng.js';

// 24 nodes (0..23): 3 concentric squares connected at midpoints
export const NMM_ADJ = [
  [1, 9], [0, 2, 4], [1, 14],
  [4, 10], [1, 3, 5, 7], [4, 13],
  [7, 11], [4, 6, 8], [7, 12],
  [0, 10, 21], [3, 9, 11, 18], [6, 10, 15],
  [8, 13, 17], [5, 12, 14, 20], [2, 13, 23],
  [11, 16], [15, 17, 19], [12, 16],
  [10, 19], [16, 18, 20, 22], [13, 19],
  [9, 22], [19, 21, 23], [14, 22],
];

export const NMM_MILLS = [
  [0,1,2],[3,4,5],[6,7,8],[9,10,11],[12,13,14],[15,16,17],[18,19,20],[21,22,23],
  [0,9,21],[3,10,18],[6,11,15],[1,4,7],[16,19,22],[8,12,17],[5,13,20],[2,14,23],
];

export function formsMill(board, node, pid) {
  return NMM_MILLS.some((m) => m.includes(node) && m.every((n) => board[n] === pid));
}

export const nineMensMorrisGame = {
  id: 'nine_mens_morris',
  name: "Nine Men's Morris",
  minPlayers: 2,
  maxPlayers: 2,
  defaultConfig: {},

  createInitialState(players, seed) {
    const p0 = players[0].id;
    const p1 = players[1].id;
    return {
      gameId: this.id,
      players: players.map((p) => ({ ...p })),
      board: Array(24).fill(null),
      toPlace: { [p0]: 9, [p1]: 9 },
      pendingCapture: false,
      turnPlayerId: p0,
      turnCount: 1,
      winnerId: null,
      phase: 'playing',
    };
  },

  getLegalActions(state, playerId) {
    if (state.phase !== 'playing' || state.turnPlayerId !== playerId) return [];
    const oppId = state.players.find((p) => p.id !== playerId).id;

    if (state.pendingCapture) {
      const oppNodes = [];
      const nonMill = [];
      for (let i = 0; i < 24; i++) {
        if (state.board[i] === oppId) {
          oppNodes.push(i);
          if (!formsMill(state.board, i, oppId)) nonMill.push(i);
        }
      }
      const targets = nonMill.length > 0 ? nonMill : oppNodes;
      return targets.map((n) => ({ type: 'REMOVE', node: n }));
    }

    if (state.toPlace[playerId] > 0) {
      const acts = [];
      for (let i = 0; i < 24; i++) if (!state.board[i]) acts.push({ type: 'PLACE', node: i });
      return acts;
    }

    const myNodes = [];
    for (let i = 0; i < 24; i++) if (state.board[i] === playerId) myNodes.push(i);
    const canFly = myNodes.length <= 3;
    const acts = [];
    for (const from of myNodes) {
      const dests = canFly
        ? Array.from({ length: 24 }, (_, k) => k).filter((k) => !state.board[k])
        : NMM_ADJ[from].filter((k) => !state.board[k]);
      for (const to of dests) acts.push({ type: 'MOVE', from, to });
    }
    return acts;
  },

  applyAction(state, playerId, action) {
    if (state.phase !== 'playing' || state.turnPlayerId !== playerId) throw new Error('Not your turn');
    const oppId = state.players.find((p) => p.id !== playerId).id;
    const board = state.board.slice();
    const toPlace = { ...state.toPlace };

    if (action.type === 'REMOVE') {
      board[action.node] = null;
      const oppCount = board.filter((x) => x === oppId).length + toPlace[oppId];
      const oppWon = oppCount < 3;
      const finished = oppWon || state.turnCount >= 120;
      return {
        nextState: {
          ...state,
          board,
          pendingCapture: false,
          turnPlayerId: finished ? null : oppId,
          turnCount: state.turnCount + 1,
          winnerId: oppWon ? playerId : null,
          phase: finished ? 'finished' : 'playing',
        },
        events: [{ type: 'REMOVE', playerId, node: action.node }],
      };
    }

    let placedNode = null;
    if (action.type === 'PLACE') {
      board[action.node] = playerId;
      toPlace[playerId] -= 1;
      placedNode = action.node;
    } else if (action.type === 'MOVE') {
      board[action.from] = null;
      board[action.to] = playerId;
      placedNode = action.to;
    }

    if (formsMill(board, placedNode, playerId)) {
      return {
        nextState: { ...state, board, toPlace, pendingCapture: true },
        events: [{ type: 'MILL', playerId }],
      };
    }

    // Check if opponent has 0 legal moves after placement phase
    const nextBase = { ...state, board, toPlace, pendingCapture: false, turnPlayerId: oppId, turnCount: state.turnCount + 1 };
    const oppLegal = this.getLegalActions(nextBase, oppId);
    const finished = oppLegal.length === 0 || state.turnCount >= 120;
    return {
      nextState: {
        ...nextBase,
        turnPlayerId: finished ? null : oppId,
        winnerId: oppLegal.length === 0 ? playerId : null,
        phase: finished ? 'finished' : 'playing',
      },
      events: [{ type: action.type, playerId }],
    };
  },

  getPlayerView(state, viewerId) {
    const scores = {};
    for (const p of state.players) {
      scores[p.id] = state.board.filter((x) => x === p.id).length + state.toPlace[p.id];
    }
    return {
      gameId: state.gameId,
      viewerId,
      players: state.players,
      board: state.board,
      toPlace: state.toPlace,
      scores,
      pendingCapture: state.pendingCapture,
      turnPlayerId: state.turnPlayerId,
      turnCount: state.turnCount,
      winnerId: state.winnerId,
      phase: state.phase,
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
