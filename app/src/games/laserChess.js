export const LC_ROWS = 8;
export const LC_COLS = 8;
// Directions: 0=N, 1=E, 2=S, 3=W
const DIR_VEC = [[-1, 0], [0, 1], [1, 0], [0, -1]];

/**
 * TV-Faithful Laser Reflection Rules (RULES_MASTER.md):
 * - king: hit = King eliminated!
 * - laser: absorbs beam (immune)
 * - square: 1-sided flat mirror facing `dir`. Head-on beam ((inDir+2)%4 === dir) reflects back (`dir`); other 3 sides DESTROY piece!
 * - triangle: 1-sided 45° diagonal mirror.
 *     dir=0 (NE mirror: reflects beam entering from N->E (inDir=2->1) and E->N (inDir=3->0); hit from S/W destroys!)
 *     dir=1 (SE mirror: reflects E->S (3->2) and S->E (0->1))
 *     dir=2 (SW mirror: reflects S->W (0->3) and W->S (1->2))
 *     dir=3 (NW mirror: reflects W->N (1->0) and N->W (2->3))
 * - splitter: immune; splits beam into TWO outputs: straight through (`inDir`) AND 90° reflection!
 */
function interactPiece(piece, inDir) {
  const { type, dir } = piece;
  if (type === 'laser') return { outs: [], hitKing: null, destroy: false };
  if (type === 'king') return { outs: [], hitKing: piece.owner, destroy: false };
  if (type === 'square') {
    if ((inDir + 2) % 4 === dir) return { outs: [dir], hitKing: null, destroy: false };
    return { outs: [], hitKing: null, destroy: true };
  }
  if (type === 'triangle') {
    // Open mirror faces are `dir` and `(dir + 1) % 4`
    const f1 = dir;
    const f2 = (dir + 1) % 4;
    const enterFace = (inDir + 2) % 4;
    if (enterFace === f1) return { outs: [f2], hitKing: null, destroy: false };
    if (enterFace === f2) return { outs: [f1], hitKing: null, destroy: false };
    return { outs: [], hitKing: null, destroy: true };
  }
  if (type === 'splitter') {
    // Straight through + 2-sided diagonal reflection depending on dir parity
    const refl = dir % 2 === 0 ? [1, 0, 3, 2][inDir] : [3, 2, 1, 0][inDir];
    return { outs: [inDir, refl], hitKing: null, destroy: false };
  }
  return { outs: [], hitKing: null, destroy: true };
}

export function traceLaserBranches(board, startR, startC, startDir) {
  const segments = []; // array of [[r1,c1], [r2,c2]]
  const destroyed = [];
  let hitKing = null;
  const visited = new Set();
  const queue = [{ r: startR, c: startC, dir: startDir }];

  while (queue.length > 0) {
    const cur = queue.shift();
    const stateKey = `${cur.r},${cur.c},${cur.dir}`;
    if (visited.has(stateKey)) continue;
    visited.add(stateKey);

    const nr = cur.r + DIR_VEC[cur.dir][0];
    const nc = cur.c + DIR_VEC[cur.dir][1];
    if (nr < 0 || nr >= LC_ROWS || nc < 0 || nc >= LC_COLS) {
      segments.push([[cur.r, cur.c], [cur.r + DIR_VEC[cur.dir][0] * 0.45, cur.c + DIR_VEC[cur.dir][1] * 0.45]]);
      continue;
    }
    segments.push([[cur.r, cur.c], [nr, nc]]);
    const piece = board[nr][nc];
    if (!piece) {
      queue.push({ r: nr, c: nc, dir: cur.dir });
      continue;
    }
    const res = interactPiece(piece, cur.dir);
    if (res.hitKing) hitKing = res.hitKing;
    if (res.destroy) destroyed.push([nr, nc]);
    for (const outDir of res.outs) {
      queue.push({ r: nr, c: nc, dir: outDir });
    }
  }

  return { segments, hitKing, destroyed };
}

export const laserChessGame = {
  id: 'laser_chess',
  name: 'Laser Chess',
  minPlayers: 2,
  maxPlayers: 2,
  defaultConfig: { boardSize: '8x8' },

  createInitialState(players) {
    const p0 = players[0].id;
    const p1 = players[1].id;
    const board = Array.from({ length: LC_ROWS }, () => Array(LC_COLS).fill(null));

    // Symmetric TV 8x8 piece set (1 Laser, 1 King, 2 Square, 5 Triangle, 1 Splitter = 10 pieces/side)
    // Verified Turn-0 safe: P1 laser at (0,0) fires South(2) into P1 triangle (3,0) dir 0 (N/E) -> reflects East!
    board[0][0] = { uid: `${p1}-laser`, type: 'laser', owner: p1, dir: 2 };
    board[0][4] = { uid: `${p1}-king`, type: 'king', owner: p1, dir: 2 };
    board[0][3] = { uid: `${p1}-sq1`, type: 'square', owner: p1, dir: 2 };
    board[1][4] = { uid: `${p1}-sq2`, type: 'square', owner: p1, dir: 2 };
    board[3][0] = { uid: `${p1}-tr1`, type: 'triangle', owner: p1, dir: 0 };
    board[1][2] = { uid: `${p1}-tr2`, type: 'triangle', owner: p1, dir: 1 };
    board[2][3] = { uid: `${p1}-tr3`, type: 'triangle', owner: p1, dir: 2 };
    board[2][5] = { uid: `${p1}-tr4`, type: 'triangle', owner: p1, dir: 1 };
    board[3][6] = { uid: `${p1}-tr5`, type: 'triangle', owner: p1, dir: 2 };
    board[3][3] = { uid: `${p1}-sp`, type: 'splitter', owner: p1, dir: 0 };

    // 180-degree symmetric P0 setup: laser at (7,7) fires North(0) into (4,7) dir 2 (S/W) -> reflects West!
    board[7][7] = { uid: `${p0}-laser`, type: 'laser', owner: p0, dir: 0 };
    board[7][3] = { uid: `${p0}-king`, type: 'king', owner: p0, dir: 0 };
    board[7][4] = { uid: `${p0}-sq1`, type: 'square', owner: p0, dir: 0 };
    board[6][3] = { uid: `${p0}-sq2`, type: 'square', owner: p0, dir: 0 };
    board[4][7] = { uid: `${p0}-tr1`, type: 'triangle', owner: p0, dir: 2 };
    board[6][5] = { uid: `${p0}-tr2`, type: 'triangle', owner: p0, dir: 3 };
    board[5][4] = { uid: `${p0}-tr3`, type: 'triangle', owner: p0, dir: 0 };
    board[5][2] = { uid: `${p0}-tr4`, type: 'triangle', owner: p0, dir: 3 };
    board[4][1] = { uid: `${p0}-tr5`, type: 'triangle', owner: p0, dir: 0 };
    board[4][4] = { uid: `${p0}-sp`, type: 'splitter', owner: p0, dir: 0 };

    return {
      gameId: this.id,
      players: players.map((p) => ({ ...p })),
      board,
      turnPlayerId: p0,
      turnCount: 1,
      lastBeams: [], // { owner, segments }
      winnerId: null,
      winReason: null,
      phase: 'playing',
      history: [],
    };
  },

  getLegalActions(state, playerId) {
    if (state.phase !== 'playing' || state.turnPlayerId !== playerId) return [];
    const actions = [];
    for (let r = 0; r < LC_ROWS; r++) {
      for (let c = 0; c < LC_COLS; c++) {
        const p = state.board[r][c];
        if (!p || p.owner !== playerId || p.type === 'laser') continue;
        actions.push({ type: 'ROTATE', at: [r, c], delta: 1 });
        actions.push({ type: 'ROTATE', at: [r, c], delta: -1 });
        for (let dr = -1; dr <= 1; dr++) {
          for (let dc = -1; dc <= 1; dc++) {
            if (dr === 0 && dc === 0) continue;
            const nr = r + dr, nc = c + dc;
            if (nr >= 0 && nr < LC_ROWS && nc >= 0 && nc < LC_COLS && !state.board[nr][nc]) {
              actions.push({ type: 'MOVE', from: [r, c], to: [nr, nc] });
            }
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

    if (action.type === 'ROTATE') {
      const [r, c] = action.at;
      board[r][c].dir = (board[r][c].dir + action.delta + 4) % 4;
    } else if (action.type === 'MOVE') {
      const [fr, fc] = action.from;
      const [tr, tc] = action.to;
      board[tr][tc] = board[fr][fc];
      board[fr][fc] = null;
    }

    // Both lasers fire at end of turn (active player's laser first, then opponent's)
    const p0Id = state.players[0].id;
    const fireOrder = playerId === p0Id ? [[p0Id, 7, 7], [oppId, 0, 0]] : [[playerId, 0, 0], [p0Id, 7, 7]];
    const lastBeams = [];
    let winnerId = null;
    let winReason = null;

    for (const [ownerId, lr, lc] of fireOrder) {
      const lp = board[lr][lc];
      if (!lp) continue;
      const res = traceLaserBranches(board, lr, lc, lp.dir);
      lastBeams.push({ owner: ownerId, segments: res.segments });
      for (const [dr, dc] of res.destroyed) {
        board[dr][dc] = null;
      }
      if (res.hitKing && !winnerId) {
        winnerId = res.hitKing === oppId ? playerId : oppId;
        winReason = res.hitKing === oppId ? 'Struck opponent King with laser!' : 'Deflected laser into own King!';
      }
    }

    const finished = Boolean(winnerId) || state.turnCount >= 90;
    return {
      nextState: {
        ...state,
        board,
        lastBeams,
        winnerId,
        winReason,
        turnCount: state.turnCount + 1,
        turnPlayerId: finished ? null : oppId,
        phase: finished ? 'finished' : 'playing',
      },
      events: [{ type: 'LASER_FIRED', playerId, winnerId }],
    };
  },

  getPlayerView(state, viewerId) {
    const scores = {};
    for (const p of state.players) {
      let cnt = 0;
      for (const row of state.board) for (const cell of row) if (cell && cell.owner === p.id) cnt++;
      scores[p.id] = cnt;
    }
    return {
      gameId: state.gameId,
      viewerId,
      players: state.players,
      board: state.board,
      scores,
      lastBeams: state.lastBeams,
      turnPlayerId: state.turnPlayerId,
      turnCount: state.turnCount,
      winnerId: state.winnerId,
      winReason: state.winReason,
      phase: state.phase,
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
