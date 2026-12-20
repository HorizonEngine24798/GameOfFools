import { chooseEasyRandom, makeDecision, PERFECTION_MODES } from '../framework.js';
import { laserChessGame, LC_ROWS, LC_COLS } from '../../games/laserChess.js';
import { alphaBetaSearch } from '../search.js';

function evalLaserBoard(state, maxId) {
  if (state.phase === 'finished') {
    if (!state.winnerId) return 0;
    return state.winnerId === maxId ? 50000 - (state.turnCount || 0) * 10 : -50000 + (state.turnCount || 0) * 10;
  }
  const oppId = state.players.find((p) => p.id !== maxId).id;
  let score = 0;
  let oppKingPos = null;
  let myKingPos = null;

  for (let r = 0; r < LC_ROWS; r++) {
    for (let c = 0; c < LC_COLS; c++) {
      const p = state.board[r][c];
      if (!p) continue;
      if (p.type === 'king') {
        if (p.owner === oppId) oppKingPos = [r, c];
        else myKingPos = [r, c];
      }
      const v = p.type === 'king' ? 5000 : p.type === 'splitter' ? 340 : 160;
      score += p.owner === maxId ? v : -v;
    }
  }

  // Encourage mirrors/splitters to advance closer to enemy King & beam longer paths to break passive draw loops
  for (let r = 0; r < LC_ROWS; r++) {
    for (let c = 0; c < LC_COLS; c++) {
      const p = state.board[r][c];
      if (!p || p.type === 'king' || p.type === 'laser') continue;
      const targetKing = p.owner === maxId ? oppKingPos : myKingPos;
      if (targetKing) {
        const dist = Math.abs(r - targetKing[0]) + Math.abs(c - targetKing[1]);
        const adv = (14 - dist) * 3;
        score += p.owner === maxId ? adv : -adv;
      }
    }
  }

  for (const beam of state.lastBeams || []) {
    const sign = beam.owner === maxId ? 1 : -1;
    score += sign * beam.segments.length * 4;
    for (const [, [r2, c2]] of beam.segments) {
      if (oppKingPos) {
        const dOpp = Math.abs(r2 - oppKingPos[0]) + Math.abs(c2 - oppKingPos[1]);
        if (dOpp <= 3) score += (4 - dOpp) * 26;
      }
      if (myKingPos) {
        const dMe = Math.abs(r2 - myKingPos[0]) + Math.abs(c2 - myKingPos[1]);
        if (dMe <= 2) score -= (3 - dMe) * 32;
      }
    }
  }
  return score;
}

function movePriority(s, m) {
  const sq = m.type === 'ROTATE' ? m.at : m.from;
  const p = sq ? s.board[sq[0]][sq[1]] : null;
  let pri = 0;
  if (m.type === 'ROTATE') pri += 20;
  if (p?.type === 'splitter') pri += 12;
  if (p?.type === 'king') pri += 8; // Check king escape early!
  const [r, c] = m.type === 'ROTATE' ? m.at : m.to;
  // Prefer central columns/rows where beams intersect
  pri += 8 - (Math.abs(r - 3.5) + Math.abs(c - 3.5));
  return pri;
}

export function chooseLaserChessAction(view, legalActions, rng, difficulty) {
  if (difficulty === 'easy') return chooseEasyRandom(legalActions, rng, 'Laser Chess');

  const myId = view.viewerId;

  // MEDIUM: Myopic heuristic without full raytrace simulation of own self-hit traps (or noisy 1-ply piece count only!)
  if (difficulty === 'medium') {
    let best = legalActions[0], bestS = -Infinity;
    for (const a of legalActions) {
      const ns = laserChessGame.applyAction(view, myId, a).nextState;
      // Medium checks material & immediate survival (1-ply, 0 opponent counter-beam lookahead) + noise
      let mat = 0;
      if (ns.phase === 'finished') {
        mat = ns.winnerId === myId ? 10000 : -10000;
      } else {
        for (let r = 0; r < LC_ROWS; r++) {
          for (let c = 0; c < LC_COLS; c++) {
            const p = ns.board[r][c];
            if (!p) continue;
            const v = p.type === 'king' ? 5000 : p.type === 'splitter' ? 300 : 140;
            mat += p.owner === myId ? v : -v;
          }
        }
      }
      const s = mat + (rng() - 0.5) * 90;
      if (s > bestS) { bestS = s; best = a; }
    }
    return makeDecision(best, {
      tier: 'medium',
      strategy: 'meta_1ply_material_safety',
      depthOrRollouts: '1-ply (no opponent beam reply)',
      evalScore: Math.round(bestS),
      reasoning: `1-ply material safety check (${Math.round(bestS)}).`,
    });
  }

  // Sort ALL legal actions by priority BEFORE any cap so bottom-row pieces (r=6,7) are never truncated!
  const getOrderedMoves = (s, pid) => {
    const all = laserChessGame.getLegalActions(s, pid);
    all.sort((a, b) => movePriority(s, b) - movePriority(s, a));
    return all.slice(0, 32);
  };

  const depth = difficulty === 'impossible' ? 3 : 2;
  const res = alphaBetaSearch({
    state: view,
    maxPlayerId: myId,
    depth,
    getCurrentPlayer: (s) => s.turnPlayerId,
    getMoves: getOrderedMoves,
    applyMove: (s, pid, m) => laserChessGame.applyAction(s, pid, m).nextState,
    isTerminal: (s) => s.phase === 'finished',
    evalFn: (s, pid) => evalLaserBoard(s, pid),
    nodeBudget: difficulty === 'impossible' ? 1100 : 420,
  });

  return makeDecision(res.move || legalActions[0], {
    tier: difficulty,
    strategy: difficulty === 'impossible' ? 'deep_laser_beam_alphabeta' : 'multi_turn_beam_lookahead',
    perfectionMode: difficulty === 'impossible' ? PERFECTION_MODES.DEEP_SEARCH_APPROX : null,
    depthOrRollouts: `${depth}-ply (${res.nodes} nodes)`,
    evalScore: Math.round(res.score),
    reasoning: `Searched ${res.nodes} raytraced mirror/splitter states (${depth}-ply) aiming at enemy King.`,
  });
}
