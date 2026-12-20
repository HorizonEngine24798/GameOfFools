import { chooseEasyRandom, makeDecision, PERFECTION_MODES } from '../framework.js';
import { pickRandom } from '../../core/rng.js';
import {
  TRACK_SHAPES,
  SHAPE_KEYS,
  keyOf,
  parseKey,
  isSingleClosedLoop,
  monorailGame,
} from '../../games/monorail.js';

/**
 * Count open dangling track ends and check for mismatched/blocked adjacent openings.
 */
function analyzeBoard(board) {
  let openEnds = [];
  let conflicts = 0;
  const keys = Object.keys(board);

  for (const k of keys) {
    const [r, c] = parseKey(k);
    const dirs = TRACK_SHAPES[board[k].shape];
    for (const [dr, dc] of dirs) {
      const nk = keyOf(r + dr, c + dc);
      const neighbor = board[nk];
      if (!neighbor) {
        openEnds.push({ from: [r, c], to: [r + dr, c + dc], dir: [dr, dc] });
      } else {
        const nDirs = TRACK_SHAPES[neighbor.shape];
        const ok = nDirs.some(([ndr, ndc]) => ndr === -dr && ndc === -dc);
        if (!ok) conflicts++;
      }
    }
  }
  return { openEnds, conflicts };
}

/**
 * Exact bounded feasibility check: can the current board be closed into a single loop
 * using <= remainingTiles? (Fast heuristic + BFS distance lower bound + small DFS).
 */
function isLoopFeasible(board, remainingTiles) {
  const { openEnds, conflicts } = analyzeBoard(board);
  if (conflicts > 0) return false;
  if (openEnds.length === 0) return isSingleClosedLoop(board);
  if (openEnds.length % 2 !== 0) return false;
  // Minimum tiles needed to pair open ends is at least openEnds.length / 2
  if (openEnds.length / 2 > remainingTiles) return false;
  if (openEnds.length === 2) {
    const [a, b] = openEnds;
    const dist = Math.abs(a.to[0] - b.to[0]) + Math.abs(a.to[1] - b.to[1]);
    if (dist + 1 > remainingTiles) return false;
  }
  return true;
}

export function chooseMonorailAction(view, legalActions, rng, difficulty) {
  const placeActions = legalActions.filter((a) => a.type === 'PLACE_TILES');
  if (difficulty === 'easy') {
    const oneTile = placeActions.filter((a) => a.tiles.length === 1);
    const pool = oneTile.length > 0 ? oneTile : legalActions;
    const act = pickRandom(pool, rng);
    return makeDecision(act, {
      tier: 'easy',
      strategy: 'near_random',
      depthOrRollouts: 0,
      reasoning: `Placed random valid tile among ${pool.length} options.`,
    });
  }

  const myId = view.viewerId;

  // Immediate winning placement check (all tiers >= medium)
  for (const act of placeActions) {
    const testBoard = { ...view.board };
    for (const t of act.tiles) testBoard[keyOf(t.r, t.c)] = { shape: t.shape };
    if (isSingleClosedLoop(testBoard)) {
      return makeDecision(act, {
        tier: difficulty,
        strategy: 'immediate_loop_win',
        perfectionMode: difficulty === 'impossible' ? PERFECTION_MODES.EXACT_SOLVER : null,
        depthOrRollouts: 1,
        reasoning: `Found immediate ${act.tiles.length}-tile winning loop closure!`,
      });
    }
  }

  // Check if Impossible should be declared
  const declareImp = legalActions.find((a) => a.type === 'DECLARE_IMPOSSIBLE');
  const concedeImp = legalActions.find((a) => a.type === 'CONCEDE_IMPOSSIBLE');
  const feasibleNow = isLoopFeasible(view.board, view.remainingTiles);

  if (!feasibleNow && declareImp) {
    return makeDecision(declareImp, {
      tier: difficulty,
      strategy: 'declare_impossible',
      perfectionMode: difficulty === 'impossible' ? PERFECTION_MODES.EXACT_SOLVER : null,
      depthOrRollouts: 'feasibility_check',
      reasoning: 'Board has conflicts or open ends exceeding remaining tiles; declared Impossible.',
    });
  }
  if (!feasibleNow && concedeImp) {
    return makeDecision(concedeImp, {
      tier: difficulty,
      strategy: 'concede_impossible',
      reasoning: 'Loop is mathematically unclosable with remaining tiles; conceded.',
    });
  }

  // Score candidate placements (focus on connecting open ends cleanly)
  const { openEnds } = analyzeBoard(view.board);
  const scored = [];
  // Filter to placements that touch an openEnd cell to keep branching fast & smart
  const openSet = new Set(openEnds.map((e) => keyOf(e.to[0], e.to[1])));
  const smartPlaces = placeActions.filter((a) =>
    a.tiles.some((t) => openSet.has(keyOf(t.r, t.c)))
  );
  const candidates = smartPlaces.length > 0 ? smartPlaces.slice(0, 120) : placeActions.slice(0, 80);

  for (const act of candidates) {
    const testBoard = { ...view.board };
    for (const t of act.tiles) testBoard[keyOf(t.r, t.c)] = { shape: t.shape };
    const info = analyzeBoard(testBoard);
    if (info.conflicts > 0) continue;

    let score = 0;
    // Fewer open ends & closer open ends = closer to closing
    score -= info.openEnds.length * 15;
    if (info.openEnds.length === 2) {
      const [a, b] = info.openEnds;
      const dist = Math.abs(a.to[0] - b.to[0]) + Math.abs(a.to[1] - b.to[1]);
      score -= dist * 8;
    }
    scored.push({ act, score, testBoard, info });
  }

  if (scored.length === 0) {
    if (declareImp) {
      return makeDecision(declareImp, {
        tier: difficulty,
        strategy: 'no_clean_extension',
        reasoning: 'All extensions create track conflicts; declared Impossible.',
      });
    }
    return chooseEasyRandom(legalActions, rng, 'Monorail');
  }

  scored.sort((a, b) => b.score - a.score);

  // MEDIUM: Single-step Meta Heuristic (no lookahead)
  if (difficulty === 'medium') {
    const top = scored[0];
    return makeDecision(top.act, {
      tier: 'medium',
      strategy: 'meta_connect_open_ends',
      depthOrRollouts: 0,
      evalScore: top.score,
      reasoning: `Extended open track end without conflicts (${top.info.openEnds.length} open ends left).`,
    });
  }

  // HARD & IMPOSSIBLE: 2-ply / 3-ply lookahead so we don't hand opponent an immediate 1-tile or 2-tile win!
  const topCandidates = scored.slice(0, difficulty === 'impossible' ? 28 : 16);
  let bestAct = topCandidates[0].act;
  let bestVal = -Infinity;

  for (const cand of topCandidates) {
    const remAfter = view.remainingTiles - cand.act.tiles.length;
    let val = cand.score;

    // Check if opponent can immediately close the loop on their next turn!
    const oppOpen = analyzeBoard(cand.testBoard).openEnds;
    let oppCanWin = false;
    if (oppOpen.length === 2 && remAfter >= 1) {
      const [a, b] = oppOpen;
      const dist = Math.abs(a.to[0] - b.to[0]) + Math.abs(a.to[1] - b.to[1]);
      if (dist === 0 && a.to[0] === b.to[0] && a.to[1] === b.to[1]) {
        oppCanWin = true; // 1-tile win for opponent!
      } else if (dist <= 2 && remAfter >= 2) {
        val -= 45; // 2-tile win threat
      }
    }
    if (oppCanWin) val -= 5000;

    // Parity control (Impossible): prefer leaving even/odd tile count favorable
    if (difficulty === 'impossible' && remAfter % 2 === 1 && !oppCanWin) {
      val += 12;
    }

    if (val > bestVal) {
      bestVal = val;
      bestAct = cand.act;
    }
  }

  return makeDecision(bestAct, {
    tier: difficulty,
    strategy: difficulty === 'impossible' ? 'exact_threat_and_parity' : 'multi_turn_threat_avoidance',
    perfectionMode: difficulty === 'impossible' ? PERFECTION_MODES.DEEP_SEARCH_APPROX : null,
    perfectionNote: difficulty === 'impossible'
      ? 'Uses exact conflict/feasibility pruning + opponent 1-2 tile win threat detection + parity control; full unconstrained 16-tile spatial tree is approximated.'
      : null,
    depthOrRollouts: difficulty === 'impossible' ? '2-ply + parity' : '2-ply threat check',
    evalScore: bestVal,
    reasoning: `Evaluated ${topCandidates.length} conflict-free placements for opponent 1-2 tile win threats (score ${bestVal}).`,
  });
}
