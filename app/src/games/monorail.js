import { createRng } from '../core/rng.js';

export const TRACK_SHAPES = {
  LR: [[0, -1], [0, 1]],
  UD: [[-1, 0], [1, 0]],
  UR: [[-1, 0], [0, 1]],
  RD: [[0, 1], [1, 0]],
  DL: [[1, 0], [0, -1]],
  LU: [[0, -1], [-1, 0]],
};

export const SHAPE_KEYS = Object.keys(TRACK_SHAPES);

export function keyOf(r, c) { return `${r},${c}`; }
export function parseKey(k) { return k.split(',').map(Number); }

/**
 * Validates that 1..3 tiles placed in one turn are distinct, empty,
 * touch at least one existing board tile, and lie in a single contiguous straight line!
 */
export function isValidLinePlacement(board, tiles) {
  if (!tiles || tiles.length < 1 || tiles.length > 3) return false;
  const coords = tiles.map((t) => [t.r, t.c]);
  const seen = new Set();
  let touchesBoard = false;

  for (const [r, c] of coords) {
    const k = keyOf(r, c);
    if (seen.has(k) || board[k]) return false;
    seen.add(k);
    for (const [dr, dc] of [[-1,0],[1,0],[0,-1],[0,1]]) {
      if (board[keyOf(r + dr, c + dc)]) touchesBoard = true;
    }
  }
  if (!touchesBoard) return false;
  if (coords.length === 1) return true;

  const sameRow = coords.every(([r]) => r === coords[0][0]);
  const sameCol = coords.every(([, c]) => c === coords[0][1]);
  if (!sameRow && !sameCol) return false;

  const vals = (sameRow ? coords.map(([, c]) => c) : coords.map(([r]) => r)).sort((a, b) => a - b);
  for (let i = 1; i < vals.length; i++) {
    if (vals[i] !== vals[i - 1] + 1) return false;
  }
  return true;
}

export function isSingleClosedLoop(board) {
  const keys = Object.keys(board);
  if (keys.length < 4) return false;

  const adj = {};
  for (const k of keys) {
    const [r, c] = parseKey(k);
    const dirs = TRACK_SHAPES[board[k].shape];
    if (!dirs) return false;
    adj[k] = [];
    for (const [dr, dc] of dirs) {
      const nk = keyOf(r + dr, c + dc);
      const neighbor = board[nk];
      if (!neighbor) return false;
      const nDirs = TRACK_SHAPES[neighbor.shape];
      if (!nDirs.some(([ndr, ndc]) => ndr === -dr && ndc === -dc)) return false;
      adj[k].push(nk);
    }
    if (adj[k].length !== 2) return false;
  }

  const visited = new Set([keys[0]]);
  const queue = [keys[0]];
  while (queue.length > 0) {
    const cur = queue.shift();
    for (const nxt of adj[cur]) {
      if (!visited.has(nxt)) { visited.add(nxt); queue.push(nxt); }
    }
  }
  return visited.size === keys.length;
}

export function getValidPlacements(board) {
  const candidateEmpty = new Set();
  for (const k of Object.keys(board)) {
    const [r, c] = parseKey(k);
    for (const [dr, dc] of [[-1,0],[1,0],[0,-1],[0,1]]) {
      const nr = r + dr, nc = c + dc;
      if (nr < -4 || nr > 4 || nc < -4 || nc > 5) continue;
      const nk = keyOf(nr, nc);
      if (!board[nk]) candidateEmpty.add(nk);
    }
  }
  return Array.from(candidateEmpty).map(parseKey);
}

export const monorailGame = {
  id: 'monorail',
  name: 'Monorail',
  minPlayers: 2,
  maxPlayers: 2,
  defaultConfig: { trackTiles: 16 },

  createInitialState(players, seed, config = {}) {
    const rng = createRng(seed);
    const trackTiles = config.trackTiles || this.defaultConfig.trackTiles;
    const starterIdx = rng() < 0.5 ? 0 : 1;

    return {
      gameId: this.id,
      players: players.map((p) => ({ ...p })),
      board: {
        '0,0': { shape: 'LR', isStation: true, owner: null },
        '0,1': { shape: 'LR', isStation: true, owner: null },
      },
      remainingTiles: trackTiles,
      turnPlayerId: players[starterIdx].id,
      phase: 'playing',
      challengeBy: null,
      winnerId: null,
      winReason: null,
      turnCount: 1,
      history: [],
    };
  },

  getLegalActions(state, playerId) {
    if (state.phase === 'finished' || state.turnPlayerId !== playerId) return [];

    if (state.phase === 'impossible_challenge') {
      const actions = [{ type: 'CONCEDE_IMPOSSIBLE' }];
      if (state.remainingTiles > 0) {
        for (const [r, c] of getValidPlacements(state.board)) {
          for (const shape of SHAPE_KEYS) {
            actions.push({ type: 'PLACE_TILES', tiles: [{ r, c, shape }] });
          }
        }
      }
      return actions;
    }

    const actions = [];
    if (state.remainingTiles > 0) actions.push({ type: 'DECLARE_IMPOSSIBLE' });

    const coords1 = getValidPlacements(state.board);
    for (const [r, c] of coords1) {
      for (const shape of SHAPE_KEYS) {
        actions.push({ type: 'PLACE_TILES', tiles: [{ r, c, shape }] });
      }
    }

    if (state.remainingTiles >= 2) {
      const seenLine = new Set();
      for (const [r, c] of coords1) {
        for (const [dr, dc] of [[0, 1], [1, 0], [0, -1], [-1, 0]]) {
          const r2 = r + dr, c2 = c + dc;
          if (r2 < -4 || r2 > 4 || c2 < -4 || c2 > 5 || state.board[keyOf(r2, c2)]) continue;
          const lineKey = [keyOf(r, c), keyOf(r2, c2)].sort().join('|');
          if (seenLine.has(lineKey)) continue;
          seenLine.add(lineKey);
          for (const s1 of SHAPE_KEYS) {
            for (const s2 of SHAPE_KEYS) {
              actions.push({ type: 'PLACE_TILES', tiles: [{ r, c, shape: s1 }, { r: r2, c: c2, shape: s2 }] });
            }
          }
        }
      }
    }
    return actions;
  },

  applyAction(state, playerId, action) {
    if (state.phase === 'finished' || state.turnPlayerId !== playerId) throw new Error('Not your turn');
    const oppId = state.players.find((p) => p.id !== playerId).id;

    if (action.type === 'DECLARE_IMPOSSIBLE') {
      if (state.phase !== 'playing') throw new Error('Already in challenge');
      return {
        nextState: {
          ...state,
          phase: 'impossible_challenge',
          challengeBy: playerId,
          turnPlayerId: oppId,
          history: [...state.history, { playerId, type: 'DECLARE_IMPOSSIBLE' }],
        },
        events: [{ type: 'DECLARE_IMPOSSIBLE', playerId }],
      };
    }

    if (action.type === 'CONCEDE_IMPOSSIBLE') {
      if (state.phase !== 'impossible_challenge') throw new Error('Not in challenge');
      return {
        nextState: {
          ...state,
          phase: 'finished',
          winnerId: state.challengeBy,
          winReason: 'Opponent conceded Impossible challenge',
          turnPlayerId: null,
        },
        events: [{ type: 'GAME_OVER', winnerId: state.challengeBy }],
      };
    }

    if (action.type === 'PLACE_TILES') {
      const tiles = action.tiles;
      if (!isValidLinePlacement(state.board, tiles) || tiles.length > state.remainingTiles) {
        throw new Error('Tiles must form a contiguous straight line touching the existing track');
      }
      const nextBoard = { ...state.board };
      for (const t of tiles) {
        nextBoard[keyOf(t.r, t.c)] = { shape: t.shape, isStation: false, owner: playerId };
      }
      const nextRem = state.remainingTiles - tiles.length;
      const loopComplete = isSingleClosedLoop(nextBoard);
      const events = [{ type: 'PLACE_TILES', playerId, tiles }];

      if (loopComplete) {
        return {
          nextState: {
            ...state,
            board: nextBoard,
            remainingTiles: nextRem,
            phase: 'finished',
            winnerId: playerId,
            winReason: state.phase === 'impossible_challenge'
              ? 'Proved loop possible & completed Monorail'
              : 'Completed Monorail closed loop',
            turnPlayerId: null,
            history: [...state.history, { playerId, type: 'PLACE_TILES', tiles }],
          },
          events: [...events, { type: 'GAME_OVER', winnerId: playerId }],
        };
      }

      if (nextRem === 0) {
        const winnerId = state.phase === 'impossible_challenge' ? state.challengeBy : oppId;
        return {
          nextState: {
            ...state,
            board: nextBoard,
            remainingTiles: 0,
            phase: 'finished',
            winnerId,
            winReason: 'No tiles remaining without a closed loop',
            turnPlayerId: null,
            history: [...state.history, { playerId, type: 'PLACE_TILES', tiles }],
          },
          events: [...events, { type: 'GAME_OVER', winnerId }],
        };
      }

      return {
        nextState: {
          ...state,
          board: nextBoard,
          remainingTiles: nextRem,
          turnPlayerId: state.phase === 'impossible_challenge' ? playerId : oppId,
          turnCount: state.turnCount + 1,
          history: [...state.history, { playerId, type: 'PLACE_TILES', tiles }],
        },
        events,
      };
    }
    throw new Error('Unknown action');
  },

  getPlayerView(state, viewerId) {
    return {
      gameId: state.gameId,
      viewerId,
      players: state.players,
      board: state.board,
      remainingTiles: state.remainingTiles,
      turnPlayerId: state.turnPlayerId,
      phase: state.phase,
      challengeBy: state.challengeBy,
      winnerId: state.winnerId,
      winReason: state.winReason,
      turnCount: state.turnCount,
      history: state.history.slice(-10),
    };
  },

  isTerminal(state) { return state.phase === 'finished'; },

  getResults(state) {
    if (state.phase !== 'finished') return null;
    const [p0, p1] = state.players;
    const loserId = state.winnerId === p0.id ? p1.id : p0.id;
    return { winners: [state.winnerId], scores: { [state.winnerId]: 1, [loserId]: 0 }, isDraw: false, reason: state.winReason };
  },
};
