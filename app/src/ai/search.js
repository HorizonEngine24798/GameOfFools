/**
 * Reusable AI Search & Game-Theory Solvers
 * - Alpha-Beta Pruning with Transposition Table (Perfect Info)
 * - Expectiminimax (Stochastic / Hidden Info Lookahead)
 * - ISMCTS / UCT (Large Imperfect-Info Games)
 * - Regret-Matching Nash Equilibrium Solver (Zero-Sum Matrix Games)
 */

const TT_EXACT = 0;
const TT_LOWER = 1;
const TT_UPPER = 2;

export function alphaBetaSearch({
  state,
  maxPlayerId,
  depth,
  getCurrentPlayer,
  getMoves,
  applyMove,
  isTerminal,
  evalFn,
  orderMoves = null,
  hashFn = null,
  tt = null,
  nodeBudget = 60000,
}) {
  let nodes = 0;
  let aborted = false;

  function ab(node, d, alpha, beta) {
    if (nodes++ >= nodeBudget) {
      aborted = true;
      return evalFn(node, maxPlayerId);
    }
    if (d <= 0 || isTerminal(node)) {
      return evalFn(node, maxPlayerId, d);
    }

    const key = hashFn && tt ? `${hashFn(node)}|${d}` : null;
    if (key && tt.has(key)) {
      const entry = tt.get(key);
      if (entry.flag === TT_EXACT) return entry.val;
      if (entry.flag === TT_LOWER && entry.val > alpha) alpha = entry.val;
      else if (entry.flag === TT_UPPER && entry.val < beta) beta = entry.val;
      if (alpha >= beta) return entry.val;
    }

    const cur = getCurrentPlayer(node);
    const isMax = cur === maxPlayerId;
    let moves = getMoves(node, cur);
    if (moves.length === 0) return evalFn(node, maxPlayerId, d);
    if (orderMoves) moves = orderMoves(node, moves, cur);

    const origAlpha = alpha;
    let bestVal = isMax ? -Infinity : Infinity;

    for (let i = 0; i < moves.length; i++) {
      const next = applyMove(node, cur, moves[i]);
      const val = ab(next, d - 1, alpha, beta);
      if (isMax) {
        if (val > bestVal) bestVal = val;
        if (val > alpha) alpha = val;
      } else {
        if (val < bestVal) bestVal = val;
        if (val < beta) beta = val;
      }
      if (alpha >= beta || aborted) break;
    }

    if (key && tt && !aborted) {
      let flag = TT_EXACT;
      if (bestVal <= origAlpha) flag = TT_UPPER;
      else if (bestVal >= beta) flag = TT_LOWER;
      if (tt.size > 80000) tt.clear();
      tt.set(key, { val: bestVal, flag });
    }
    return bestVal;
  }

  const cur = getCurrentPlayer(state);
  let rootMoves = getMoves(state, cur);
  if (rootMoves.length === 0) return { move: null, score: 0, nodes: 0, aborted: false };
  if (orderMoves) rootMoves = orderMoves(state, rootMoves, cur);

  let bestMove = rootMoves[0];
  let bestScore = -Infinity;

  // Iterative deepening (1 .. depth): orders root moves by actual evaluation & guarantees complete shallower fallback if budget expires!
  let orderedRoot = rootMoves.slice();
  for (let curDepth = 1; curDepth <= depth; curDepth++) {
    let iterBestMove = orderedRoot[0];
    let iterBestScore = -Infinity;
    const scoredMoves = [];

    for (let i = 0; i < orderedRoot.length; i++) {
      const m = orderedRoot[i];
      const next = applyMove(state, cur, m);
      const val = ab(next, curDepth - 1, iterBestScore, Infinity);
      if (aborted) break;
      scoredMoves.push({ m, val });
      if (val > iterBestScore) {
        iterBestScore = val;
        iterBestMove = m;
      }
    }

    if (scoredMoves.length > 0) {
      // If full iteration completed, adopt iterBestMove; if partial, adopt only if strictly better than best completed depth
      if (!aborted || iterBestScore > bestScore) {
        bestMove = iterBestMove;
        bestScore = iterBestScore;
      }
      scoredMoves.sort((a, b) => b.val - a.val);
      const searchedSet = new Set(scoredMoves.map((x) => x.m));
      orderedRoot = [
        ...scoredMoves.map((x) => x.m),
        ...orderedRoot.filter((m) => !searchedSet.has(m)),
      ];
    }
    if (aborted || bestScore >= 45000) break;
  }

  return { move: bestMove, score: bestScore, nodes, aborted };
}

/**
 * Regret-Matching solver for 2-player zero-sum matrix games.
 * payoffMatrix[i][j] = payoff to Row player (Maximizer) when Row plays i, Col plays j.
 * Returns { rowStrategy: number[], colStrategy: number[], gameValue: number }.
 */
export function solveZeroSumMatrixGame(payoffMatrix, iterations = 500) {
  const m = payoffMatrix.length;
  const n = payoffMatrix[0].length;
  const rowRegret = new Float64Array(m);
  const colRegret = new Float64Array(n);
  const rowSum = new Float64Array(m);
  const colSum = new Float64Array(n);

  function regretToStrategy(regrets, len) {
    let posSum = 0;
    const strat = new Float64Array(len);
    for (let i = 0; i < len; i++) {
      const r = regrets[i] > 0 ? regrets[i] : 0;
      strat[i] = r;
      posSum += r;
    }
    if (posSum > 0) {
      for (let i = 0; i < len; i++) strat[i] /= posSum;
    } else {
      for (let i = 0; i < len; i++) strat[i] = 1 / len;
    }
    return strat;
  }

  for (let iter = 0; iter < iterations; iter++) {
    const p = regretToStrategy(rowRegret, m);
    const q = regretToStrategy(colRegret, n);
    for (let i = 0; i < m; i++) rowSum[i] += p[i];
    for (let j = 0; j < n; j++) colSum[j] += q[j];

    // Expected payoffs for each row action against q
    let expectedVal = 0;
    const rowActionVals = new Float64Array(m);
    for (let i = 0; i < m; i++) {
      let v = 0;
      for (let j = 0; j < n; j++) v += payoffMatrix[i][j] * q[j];
      rowActionVals[i] = v;
      expectedVal += p[i] * v;
    }
    for (let i = 0; i < m; i++) {
      rowRegret[i] += rowActionVals[i] - expectedVal;
    }

    // Expected payoffs for each col action against p (col minimizes row payoff)
    const colActionVals = new Float64Array(n);
    for (let j = 0; j < n; j++) {
      let v = 0;
      for (let i = 0; i < m; i++) v += payoffMatrix[i][j] * p[i];
      colActionVals[j] = v;
    }
    for (let j = 0; j < n; j++) {
      colRegret[j] += expectedVal - colActionVals[j];
    }
  }

  const rowStrategy = Array.from(rowSum).map((v) => v / iterations);
  const colStrategy = Array.from(colSum).map((v) => v / iterations);
  let gameValue = 0;
  for (let i = 0; i < m; i++) {
    for (let j = 0; j < n; j++) {
      gameValue += rowStrategy[i] * colStrategy[j] * payoffMatrix[i][j];
    }
  }
  return { rowStrategy, colStrategy, gameValue };
}

export function sampleFromDistribution(probs, rng) {
  const r = rng();
  let acc = 0;
  for (let i = 0; i < probs.length; i++) {
    acc += probs[i];
    if (r <= acc) return i;
  }
  return probs.length - 1;
}
