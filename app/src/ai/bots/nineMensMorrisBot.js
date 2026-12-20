import { chooseEasyRandom, makeDecision, PERFECTION_MODES } from '../framework.js';
import { nineMensMorrisGame, formsMill, NMM_ADJ } from '../../games/nineMensMorris.js';
import { alphaBetaSearch } from '../search.js';

function evalNmm(state, maxId) {
  if (state.phase === 'finished') {
    if (!state.winnerId) return 0;
    return state.winnerId === maxId ? 50000 : -50000;
  }
  const oppId = state.players.find((p) => p.id !== maxId).id;
  const myCnt = state.board.filter((x) => x === maxId).length + state.toPlace[maxId];
  const oppCnt = state.board.filter((x) => x === oppId).length + state.toPlace[oppId];
  let score = (myCnt - oppCnt) * 120;
  // Mobility & intersection control
  for (let i = 0; i < 24; i++) {
    if (state.board[i] === maxId) score += NMM_ADJ[i].length * 6;
    else if (state.board[i] === oppId) score -= NMM_ADJ[i].length * 6;
  }
  return score;
}

export function chooseNineMensMorrisAction(view, legalActions, rng, difficulty) {
  if (difficulty === 'easy') return chooseEasyRandom(legalActions, rng, "Nine Men's Morris");

  const myId = view.viewerId;
  if (difficulty === 'medium') {
    let best = legalActions[0], bestS = -Infinity;
    for (const a of legalActions) {
      let s = 0;
      if (a.type === 'PLACE' || a.type === 'MOVE') {
        const b = view.board.slice();
        if (a.type === 'MOVE') b[a.from] = null;
        const dest = a.type === 'PLACE' ? a.node : a.to;
        b[dest] = myId;
        if (formsMill(b, dest, myId)) s += 500;
        s += NMM_ADJ[dest].length * 10;
      } else if (a.type === 'REMOVE') {
        s += NMM_ADJ[a.node].length * 15;
      }
      if (s > bestS) { bestS = s; best = a; }
    }
    return makeDecision(best, {
      tier: 'medium',
      strategy: 'meta_mill_and_crossroads',
      depthOrRollouts: '1-ply',
      reasoning: `Prioritized forming Mills and controlling 4-way crossroads (score ${bestS}).`,
    });
  }

  const depth = difficulty === 'impossible' ? 4 : 3;
  const res = alphaBetaSearch({
    state: view,
    maxPlayerId: myId,
    depth,
    getCurrentPlayer: (s) => s.turnPlayerId,
    getMoves: (s, pid) => nineMensMorrisGame.getLegalActions(s, pid).slice(0, 30),
    applyMove: (s, pid, m) => nineMensMorrisGame.applyAction(s, pid, m).nextState,
    isTerminal: (s) => s.phase === 'finished',
    evalFn: (s, pid) => evalNmm(s, pid),
    nodeBudget: difficulty === 'impossible' ? 35000 : 12000,
  });

  return makeDecision(res.move, {
    tier: difficulty,
    strategy: difficulty === 'impossible' ? 'deep_nmm_alphabeta' : 'multi_turn_mill_lookahead',
    perfectionMode: difficulty === 'impossible' ? PERFECTION_MODES.DEEP_SEARCH_APPROX : null,
    depthOrRollouts: `${depth}-ply (${res.nodes} nodes)`,
    evalScore: Math.round(res.score),
    reasoning: `Searched ${res.nodes} positions at ${depth}-ply; selected ${res.move.type} (eval ${Math.round(res.score)}).`,
  });
}
