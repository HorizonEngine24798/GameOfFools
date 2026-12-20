import { chooseEasyRandom, makeDecision, PERFECTION_MODES } from '../framework.js';
import { alphaBetaSearch } from '../search.js';
import { twelveChessGame, ROWS, COLS } from '../../games/twelveChess.js';

const PIECE_VAL = {
  man: 100,
  minister: 280,
  general: 320,
  feudal_lord: 480,
  king: 10000,
};

function evaluateBoard(state, maxPlayerId, depthBonus = 0, mode = 'balanced') {
  if (state.phase === 'finished') {
    if (!state.winnerId) return 0;
    return state.winnerId === maxPlayerId ? 50000 + depthBonus * 100 : -50000 - depthBonus * 100;
  }

  const p0 = state.players[0].id;
  const maxIdx = p0 === maxPlayerId ? 0 : 1;
  const minPlayerId = state.players[1 - maxIdx].id;
  let score = 0;

  // King survival threat
  if (state.kingInTerritory === maxPlayerId) score += 2500;
  if (state.kingInTerritory === minPlayerId) score -= 2500;

  const rushWeight = mode === 'king_rush' ? 1.6 : 1.0;

  for (let r = 0; r < ROWS; r++) {
    for (let c = 0; c < COLS; c++) {
      const cell = state.board[r][c];
      if (!cell) continue;
      const isMax = cell.owner === maxPlayerId;
      const ownerIdx = cell.owner === p0 ? 0 : 1;
      const advance = ownerIdx === 0 ? (3 - r) : r; // 0..3 toward enemy back row

      let val = PIECE_VAL[cell.type] || 0;
      if (cell.type === 'king') {
        val += advance * 65 * rushWeight;
      } else if (cell.type === 'man') {
        val += advance * 28;
      } else if (c === 1) {
        val += 18; // center column control
      }

      score += isMax ? val : -val;
    }
  }

  // Reserve pieces (slightly lower than on-board value, but drops are flexible)
  for (const t of state.reserves[maxPlayerId]) score += (PIECE_VAL[t] || 100) * 0.88;
  for (const t of state.reserves[minPlayerId]) score -= (PIECE_VAL[t] || 100) * 0.88;

  return score;
}

function hashState(state) {
  let s = state.turnPlayerId + '|' + (state.kingInTerritory || '');
  for (let r = 0; r < ROWS; r++) {
    for (let c = 0; c < COLS; c++) {
      const cell = state.board[r][c];
      s += cell ? `${cell.owner[1]}${cell.type[0]}` : '.';
    }
  }
  s += '|' + state.reserves[state.players[0].id].join(',') + '|' + state.reserves[state.players[1].id].join(',');
  return s;
}

function orderMoves(state, moves) {
  return moves.slice().sort((a, b) => {
    const scoreMove = (m) => {
      if (m.type === 'MOVE') {
        const target = state.board[m.to[0]][m.to[1]];
        if (target && target.type === 'king') return 1000;
        if (target) return 200 + (PIECE_VAL[target.type] || 0);
        return 20;
      }
      return 40; // drops
    };
    return scoreMove(b) - scoreMove(a);
  });
}

export function chooseTwelveChessAction(view, legalActions, rng, difficulty) {
  if (difficulty === 'easy') {
    return chooseEasyRandom(legalActions, rng, 'Twelve Chess');
  }

  const myId = view.viewerId;

  // MEDIUM: 1-ply Broadcast Meta Heuristic (no multi-turn lookahead)
  if (difficulty === 'medium') {
    let bestMove = legalActions[0];
    let bestScore = -Infinity;
    for (const m of legalActions) {
      const { nextState } = twelveChessGame.applyAction(view, myId, m);
      const val = evaluateBoard(nextState, myId, 0, 'balanced') + (rng() - 0.5) * 4;
      if (val > bestScore) {
        bestScore = val;
        bestMove = m;
      }
    }
    return makeDecision(bestMove, {
      tier: 'medium',
      strategy: 'meta_1ply_positional',
      depthOrRollouts: '1-ply',
      evalScore: Math.round(bestScore),
      reasoning: `Evaluated ${legalActions.length} legal moves at 1-ply (material + King territory invasion + center control); best score ${Math.round(bestScore)}.`,
    });
  }

  // HARD: Multi-strategy + Depth-5 Alpha-Beta Lookahead
  if (difficulty === 'hard') {
    const myReserveCount = view.reserves[myId].length;
    const mode = myReserveCount >= 2 ? 'drop_pressure' : 'king_rush';
    const tt = new Map();
    const res = alphaBetaSearch({
      state: view,
      maxPlayerId: myId,
      depth: 5,
      getCurrentPlayer: (s) => s.turnPlayerId,
      getMoves: (s, pid) => twelveChessGame.getLegalActions(s, pid),
      applyMove: (s, pid, m) => twelveChessGame.applyAction(s, pid, m).nextState,
      isTerminal: (s) => s.phase === 'finished',
      evalFn: (s, pid, d) => evaluateBoard(s, pid, d, mode),
      orderMoves,
      hashFn: hashState,
      tt,
      nodeBudget: 35000,
    });

    return makeDecision(res.move, {
      tier: 'hard',
      strategy: `alphabeta_${mode}`,
      depthOrRollouts: `5-ply (${res.nodes} nodes)`,
      evalScore: Math.round(res.score),
      reasoning: `Alpha-Beta 5-ply search (${res.nodes} nodes, ${mode} eval) selected ${res.move.type} with score ${Math.round(res.score)}.`,
    });
  }

  // IMPOSSIBLE: Deep Alpha-Beta + Transposition Table (depth 7)
  const tt = new Map();
  const res = alphaBetaSearch({
    state: view,
    maxPlayerId: myId,
    depth: 7,
    getCurrentPlayer: (s) => s.turnPlayerId,
    getMoves: (s, pid) => twelveChessGame.getLegalActions(s, pid),
    applyMove: (s, pid, m) => twelveChessGame.applyAction(s, pid, m).nextState,
    isTerminal: (s) => s.phase === 'finished',
    evalFn: (s, pid, d) => evaluateBoard(s, pid, d, 'balanced'),
    orderMoves,
    hashFn: hashState,
    tt,
    nodeBudget: 85000,
  });

  return makeDecision(res.move, {
    tier: 'impossible',
    strategy: 'deep_alphabeta_tt',
    perfectionMode: PERFECTION_MODES.DEEP_SEARCH_APPROX,
    perfectionNote: 'Depth-7 Alpha-Beta + Zobrist/hash Transposition Table. Full Dobutsu Shogi solved tablebase (~1.5B states) exceeds browser memory.',
    depthOrRollouts: `7-ply (${res.nodes} nodes)`,
    evalScore: Math.round(res.score),
    reasoning: `Deep 7-ply TT search (${res.nodes} nodes) found ${res.move.type} (eval ${Math.round(res.score)}).`,
  });
}
