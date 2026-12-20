import { createRng, shuffleWithRng } from '../core/rng.js';

export const NJ_ROWS = 9;
export const NJ_COLS = 6;
// Symmetric minus zones on middle dividing rows (rows 4 and 5)
export const MINUS_SQUARES = new Set(['4,1', '4,4', '5,1', '5,4']);

export function resolveBattle(attVal, defVal, isMinus) {
  if (attVal === 'king' && defVal === 'king') return 'BOUNCE'; // King vs King: nothing happens
  if (defVal === 'king') return 'WIN';
  if (attVal === 'king') return 'LOSE_KING';
  if (attVal === 'mine' || defVal === 'mine') return 'BOTH_DIE';

  const metric = isMinus ? Math.abs(attVal - defVal) : (attVal + defVal);
  if (attVal === defVal) return 'BOTH_DIE';
  if (metric >= 10) return attVal > defVal ? 'WIN' : 'LOSE';
  return attVal < defVal ? 'WIN' : 'LOSE';
}

// Territory slots per side (index 0..4 = back row). 14 pieces fill 14 of these slots.
const SLOTS_TOP = [
  [0,0],[0,1],[0,2],[0,3],[0,4],[0,5],
  [1,0],[1,1],[1,2],[1,3],[1,4],[1,5],
  [2,1],[2,4],
];
const SLOTS_BOT = [
  [8,0],[8,1],[8,2],[8,3],[8,4],[8,5],
  [7,0],[7,1],[7,2],[7,3],[7,4],[7,5],
  [6,1],[6,4],
];
export const NJ_BACK_ROW = (state, pid) => (pid === state.players[0].id ? NJ_ROWS - 1 : 0);

export const numberChessGame = {
  id: 'number_chess',
  name: 'Number Chess',
  minPlayers: 2,
  maxPlayers: 2,
  defaultConfig: {},

  createInitialState(players, seed) {
    const rng = createRng(seed);
    const p0 = players[0].id;
    const p1 = players[1].id;
    const board = Array.from({ length: NJ_ROWS }, () => Array(NJ_COLS).fill(null));

    // Random secret setup: King hidden somewhere on the back row, the other 13 pieces shuffled
    // across the remaining territory slots. UIDs are anonymous so they never leak piece identity.
    const setupSide = (pid, slots) => {
      const backIdx = Math.floor(rng() * 6);
      const others = shuffleWithRng([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 'mine', 'mine', 'mine'], rng);
      const uidPerm = shuffleWithRng(Array.from({ length: 14 }, (_, k) => k), rng);
      let oi = 0;
      slots.forEach(([r, c], idx) => {
        const val = idx === backIdx ? 'king' : others[oi++];
        board[r][c] = { uid: `${pid}-u${uidPerm[idx]}`, owner: pid, val, revealed: false, moved: false };
      });
    };
    setupSide(p1, SLOTS_TOP);
    setupSide(p0, SLOTS_BOT);

    return {
      gameId: this.id,
      players: players.map((p) => ({ ...p })),
      board,
      graveyard: { [p0]: [], [p1]: [] },
      turnPlayerId: p0,
      turnCount: 1,
      winnerId: null,
      winReason: null,
      lastBattle: null,
      phase: 'playing',
      history: [],
    };
  },

  getLegalActions(state, playerId) {
    if (state.phase !== 'playing' || state.turnPlayerId !== playerId) return [];
    const fwd = playerId === state.players[0].id ? -1 : 1;
    const actions = [];

    for (let r = 0; r < NJ_ROWS; r++) {
      for (let c = 0; c < NJ_COLS; c++) {
        const p = state.board[r][c];
        if (!p || p.owner !== playerId || p.val === 'mine') continue;
        const dirs = [[0, -1], [0, 1], [fwd, 0], [fwd, -1], [fwd, 1]];
        for (const [dr, dc] of dirs) {
          const nr = r + dr, nc = c + dc;
          if (nr < 0 || nr >= NJ_ROWS || nc < 0 || nc >= NJ_COLS) continue;
          const target = state.board[nr][nc];
          if (!target || target.owner !== playerId) {
            actions.push({ type: 'MOVE', from: [r, c], to: [nr, nc] });
          }
        }
        // Special: 2 steps straight forward (no jumping)
        const r1 = r + fwd, r2 = r + 2 * fwd;
        if (r2 >= 0 && r2 < NJ_ROWS && !state.board[r1][c]) {
          const t2 = state.board[r2][c];
          if (!t2 || t2.owner !== playerId) {
            actions.push({ type: 'MOVE', from: [r, c], to: [r2, c] });
          }
        }
      }
    }
    return actions;
  },

  applyAction(state, playerId, action) {
    if (state.phase !== 'playing' || state.turnPlayerId !== playerId) throw new Error('Not your turn');
    const oppId = state.players.find((p) => p.id !== playerId).id;
    const board = state.board.map((row) => row.map((cell) => (cell ? { ...cell } : null)));
    const [fr, fc] = action.from;
    const [tr, tc] = action.to;
    const att = board[fr][fc];
    const def = board[tr][tc];
    const graveyard = {
      [playerId]: (state.graveyard?.[playerId] || []).slice(),
      [oppId]: (state.graveyard?.[oppId] || []).slice(),
    };
    let winnerId = null;
    let winReason = null;
    let lastBattle = null;
    att.moved = true;

    if (!def) {
      board[tr][tc] = att;
      board[fr][fc] = null;
    } else {
      const isMinus = MINUS_SQUARES.has(`${tr},${tc}`) || MINUS_SQUARES.has(`${fr},${fc}`);
      const outcome = resolveBattle(att.val, def.val, isMinus);
      att.revealed = true;
      def.revealed = true;
      const signLabel = isMinus ? 'Minus (−)' : 'Plus (+)';

      if (outcome === 'BOUNCE') {
        lastBattle = 'Battle: King met King — nothing happens (both revealed).';
      } else if (outcome === 'WIN') {
        board[fr][fc] = null;
        if (def.val === 'king') { winnerId = playerId; winReason = 'Captured enemy King'; }
        board[tr][tc] = att;
        graveyard[oppId].push(def.val);
        lastBattle = `Battle (${signLabel}): [${att.val}] defeated [${def.val}]!`;
      } else if (outcome === 'LOSE_KING') {
        board[fr][fc] = null;
        graveyard[playerId].push(att.val);
        winnerId = oppId;
        winReason = 'Attacking King was captured';
        lastBattle = `Battle: King walked into [${def.val}] and fell!`;
      } else if (outcome === 'BOTH_DIE') {
        board[fr][fc] = null;
        board[tr][tc] = null;
        graveyard[playerId].push(att.val);
        graveyard[oppId].push(def.val);
        lastBattle = `Battle (${signLabel}): [${att.val}] vs [${def.val}] — both destroyed!`;
      } else {
        board[fr][fc] = null;
        graveyard[playerId].push(att.val);
        lastBattle = `Battle (${signLabel}): [${att.val}] lost against [${def.val}]!`;
      }
    }

    // Check if opponent lost all non-King soldiers or has 0 legal moves
    if (!winnerId) {
      let oppSoldiers = 0;
      for (let r = 0; r < NJ_ROWS; r++) {
        for (let c = 0; c < NJ_COLS; c++) {
          const cell = board[r][c];
          if (cell && cell.owner === oppId && typeof cell.val === 'number') oppSoldiers++;
        }
      }
      const nextProbe = { ...state, board, turnPlayerId: oppId, phase: 'playing' };
      if (oppSoldiers === 0 || this.getLegalActions(nextProbe, oppId).length === 0) {
        winnerId = playerId;
        winReason = oppSoldiers === 0 ? 'Eliminated all enemy Number Soldiers' : 'Opponent has 0 legal moves';
      }
    }

    const finished = Boolean(winnerId) || state.turnCount >= 120;
    return {
      nextState: {
        ...state,
        board,
        graveyard,
        winnerId,
        winReason,
        lastBattle,
        turnCount: state.turnCount + 1,
        turnPlayerId: finished ? null : oppId,
        phase: finished ? 'finished' : 'playing',
        history: lastBattle ? [...state.history, lastBattle] : state.history,
      },
      events: [{ type: 'MOVE', playerId }],
    };
  },

  getPlayerView(state, viewerId) {
    const scores = {};
    for (const p of state.players) {
      let cnt = 0;
      for (const row of state.board) for (const cell of row) if (cell && cell.owner === p.id) cnt++;
      scores[p.id] = cnt;
    }
    const board = state.board.map((row) =>
      row.map((cell) => {
        if (!cell) return null;
        const showVal = cell.owner === viewerId || cell.revealed || state.phase === 'finished';
        return { uid: cell.uid, owner: cell.owner, val: showVal ? cell.val : '?', revealed: cell.revealed, moved: Boolean(cell.moved) };
      })
    );
    return {
      gameId: state.gameId,
      viewerId,
      players: state.players,
      board,
      graveyard: {
        [state.players[0].id]: (state.graveyard?.[state.players[0].id] || []).slice(),
        [state.players[1].id]: (state.graveyard?.[state.players[1].id] || []).slice(),
      },
      scores,
      lastBattle: state.lastBattle,
      turnPlayerId: state.turnPlayerId,
      turnCount: state.turnCount,
      winnerId: state.winnerId,
      winReason: state.winReason,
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
    return { winners: [state.winnerId], scores: { [state.winnerId]: 1, [loserId]: 0 }, isDraw: false, reason: state.winReason };
  },
};
