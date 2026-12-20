import { createRng } from '../core/rng.js';

export const ROWS = 4;
export const COLS = 3;

export function getPieceDirs(type, ownerIdx) {
  const fwd = ownerIdx === 0 ? -1 : 1;
  switch (type) {
    case 'king':
      return [[-1,-1],[-1,0],[-1,1],[0,-1],[0,1],[1,-1],[1,0],[1,1]];
    case 'minister':
      return [[-1,-1],[-1,1],[1,-1],[1,1]];
    case 'general':
      return [[-1,0],[1,0],[0,-1],[0,1]];
    case 'man':
      return [[fwd, 0]];
    case 'feudal_lord':
      return [[fwd,-1],[fwd,0],[fwd,1],[0,-1],[0,1],[-fwd,0]];
    default:
      return [];
  }
}

export const twelveChessGame = {
  id: 'twelve_chess',
  name: 'Twelve Chess',
  minPlayers: 2,
  maxPlayers: 2,
  defaultConfig: {},

  createInitialState(players, seed) {
    const rng = createRng(seed);
    const p0 = players[0].id;
    const p1 = players[1].id;
    const board = Array.from({ length: ROWS }, () => Array(COLS).fill(null));

    board[0][0] = { uid: 'tc-p1-gen', type: 'general', owner: p1 };
    board[0][1] = { uid: 'tc-p1-king', type: 'king', owner: p1 };
    board[0][2] = { uid: 'tc-p1-min', type: 'minister', owner: p1 };
    board[1][1] = { uid: 'tc-p1-man', type: 'man', owner: p1 };

    board[3][0] = { uid: 'tc-p0-min', type: 'minister', owner: p0 };
    board[3][1] = { uid: 'tc-p0-king', type: 'king', owner: p0 };
    board[3][2] = { uid: 'tc-p0-gen', type: 'general', owner: p0 };
    board[2][1] = { uid: 'tc-p0-man', type: 'man', owner: p0 };

    const starterIdx = rng() < 0.5 ? 0 : 1;
    return {
      gameId: this.id,
      players: players.map((p) => ({ ...p })),
      board,
      reserves: { [p0]: [], [p1]: [] },
      reserveUids: { [p0]: [], [p1]: [] },
      turnPlayerId: players[starterIdx].id,
      turnCount: 1,
      winnerId: null,
      winReason: null,
      kingInTerritory: null,
      phase: 'playing',
      lastMove: null,
    };
  },

  getLegalActions(state, playerId) {
    if (state.phase !== 'playing' || state.turnPlayerId !== playerId) return [];
    const ownerIdx = state.players[0].id === playerId ? 0 : 1;
    const oppBackRow = ownerIdx === 0 ? 0 : 3;
    const actions = [];

    for (let r = 0; r < ROWS; r++) {
      for (let c = 0; c < COLS; c++) {
        const piece = state.board[r][c];
        if (!piece || piece.owner !== playerId) continue;
        const dirs = getPieceDirs(piece.type, ownerIdx);
        for (const [dr, dc] of dirs) {
          const nr = r + dr;
          const nc = c + dc;
          if (nr < 0 || nr >= ROWS || nc < 0 || nc >= COLS) continue;
          const target = state.board[nr][nc];
          if (target && target.owner === playerId) continue;
          actions.push({ type: 'MOVE', from: [r, c], to: [nr, nc] });
        }
      }
    }

    const seenTypes = new Set();
    for (const pType of state.reserves[playerId]) {
      if (seenTypes.has(pType)) continue;
      seenTypes.add(pType);
      for (let r = 0; r < ROWS; r++) {
        if (r === oppBackRow) continue;
        for (let c = 0; c < COLS; c++) {
          if (!state.board[r][c]) {
            actions.push({ type: 'DROP', pieceType: pType, to: [r, c] });
          }
        }
      }
    }
    return actions;
  },

  applyAction(state, playerId, action) {
    if (state.phase !== 'playing' || state.turnPlayerId !== playerId) throw new Error('Not your turn');
    const ownerIdx = state.players[0].id === playerId ? 0 : 1;
    const oppId = state.players[1 - ownerIdx].id;
    const oppBackRow = ownerIdx === 0 ? 0 : 3;
    const p0Id = state.players[0].id;
    const p1Id = state.players[1].id;

    const board = state.board.map((row) => row.map((cell) => (cell ? { ...cell } : null)));
    const reserves = { [p0Id]: state.reserves[p0Id].slice(), [p1Id]: state.reserves[p1Id].slice() };
    const reserveUids = {
      [p0Id]: (state.reserveUids?.[p0Id] || []).slice(),
      [p1Id]: (state.reserveUids?.[p1Id] || []).slice(),
    };
    const events = [];
    let winnerId = null;
    let winReason = null;

    if (action.type === 'MOVE') {
      const [fr, fc] = action.from;
      const [tr, tc] = action.to;
      const piece = board[fr][fc];
      if (!piece || piece.owner !== playerId) throw new Error('Invalid source piece');
      const target = board[tr][tc];
      if (target && target.owner === playerId) throw new Error('Cannot capture own piece');

      if (target) {
        if (target.type === 'king') {
          winnerId = playerId;
          winReason = 'Captured opponent King';
        } else {
          const capturedType = target.type === 'feudal_lord' ? 'man' : target.type;
          reserves[playerId].push(capturedType);
          reserveUids[playerId].push(target.uid || `tc-cap-${state.turnCount}`);
        }
        events.push({ type: 'CAPTURE', playerId, captured: target.type, at: [tr, tc] });
      }

      board[fr][fc] = null;
      let movedType = piece.type;
      if (movedType === 'man' && tr === oppBackRow) {
        movedType = 'feudal_lord';
        events.push({ type: 'PROMOTE', playerId, at: [tr, tc] });
      }
      board[tr][tc] = { uid: piece.uid, type: movedType, owner: playerId };
      events.push({ type: 'MOVE', playerId, from: [fr, fc], to: [tr, tc] });
    } else if (action.type === 'DROP') {
      const [tr, tc] = action.to;
      if (tr === oppBackRow || board[tr][tc]) throw new Error('Invalid drop square');
      const idx = reserves[playerId].indexOf(action.pieceType);
      if (idx === -1) throw new Error('Piece not in reserve');
      reserves[playerId].splice(idx, 1);
      const uid = reserveUids[playerId].splice(idx, 1)[0] || `tc-drop-${state.turnCount}`;
      board[tr][tc] = { uid, type: action.pieceType, owner: playerId };
      events.push({ type: 'DROP', playerId, pieceType: action.pieceType, to: [tr, tc] });
    } else {
      throw new Error('Unknown action');
    }

    if (!winnerId && state.kingInTerritory === oppId) {
      winnerId = oppId;
      winReason = 'King survived 1 turn in enemy territory';
    }

    let nextKingInTerritory = null;
    if (!winnerId) {
      for (let c = 0; c < COLS; c++) {
        const cell = board[oppBackRow][c];
        if (cell && cell.owner === playerId && cell.type === 'king') {
          nextKingInTerritory = playerId;
        }
      }
    }

    const maxTurnsReached = !winnerId && state.turnCount >= 120;
    const finished = Boolean(winnerId) || maxTurnsReached;

    return {
      nextState: {
        ...state,
        board,
        reserves,
        reserveUids,
        turnPlayerId: finished ? null : oppId,
        turnCount: state.turnCount + 1,
        winnerId,
        winReason: maxTurnsReached ? 'Turn limit draw' : winReason,
        kingInTerritory: nextKingInTerritory,
        phase: finished ? 'finished' : 'playing',
        lastMove: action,
      },
      events,
    };
  },

  getPlayerView(state, viewerId) {
    return {
      gameId: state.gameId,
      viewerId,
      players: state.players,
      board: state.board,
      reserves: state.reserves,
      reserveUids: state.reserveUids,
      turnPlayerId: state.turnPlayerId,
      turnCount: state.turnCount,
      winnerId: state.winnerId,
      winReason: state.winReason,
      kingInTerritory: state.kingInTerritory,
      phase: state.phase,
      lastMove: state.lastMove,
    };
  },

  isTerminal(state) { return state.phase === 'finished'; },

  getResults(state) {
    if (state.phase !== 'finished') return null;
    const [p0, p1] = state.players;
    if (!state.winnerId) {
      return { winners: [p0.id, p1.id], scores: { [p0.id]: 0.5, [p1.id]: 0.5 }, isDraw: true };
    }
    const loserId = state.winnerId === p0.id ? p1.id : p0.id;
    return {
      winners: [state.winnerId],
      scores: { [state.winnerId]: 1, [loserId]: 0 },
      isDraw: false,
      reason: state.winReason,
    };
  },
};
