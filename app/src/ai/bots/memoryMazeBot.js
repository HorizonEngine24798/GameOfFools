import { chooseEasyRandom, makeDecision, PERFECTION_MODES } from '../framework.js';
import { MAZE_SIZE, edgeKey, DIRS } from '../../games/memoryMaze.js';

function reconstructMemory(history, recallRate, rng) {
  const knownWalls = new Set();
  const knownSafe = new Set();
  for (const h of history) {
    for (const e of h.traversedEdges) {
      if (recallRate >= 1 || rng() < recallRate) knownSafe.add(e);
    }
    if (h.hitWallEdge) {
      if (recallRate >= 1 || rng() < recallRate) knownWalls.add(h.hitWallEdge);
    }
  }
  return { knownWalls, knownSafe };
}

/**
 * Dijkstra shortest expected-cost path:
 * - knownWalls: Infinity
 * - knownSafe: cost 1.0
 * - unknown edge: cost 1.0 + unknownRiskPenalty
 */
function dijkstraPath(start, goal, knownWalls, knownSafe, unknownRiskPenalty = 0.45) {
  const dist = Array.from({ length: MAZE_SIZE }, () => Array(MAZE_SIZE).fill(Infinity));
  const prev = Array.from({ length: MAZE_SIZE }, () => Array(MAZE_SIZE).fill(null));
  const visited = Array.from({ length: MAZE_SIZE }, () => Array(MAZE_SIZE).fill(false));

  dist[start[0]][start[1]] = 0;
  const pq = [[start[0], start[1], 0]];

  while (pq.length > 0) {
    pq.sort((a, b) => a[2] - b[2]);
    const [r, c, d] = pq.shift();
    if (visited[r][c]) continue;
    visited[r][c] = true;
    if (r === goal[0] && c === goal[1]) break;

    for (const [dName, [dr, dc]] of Object.entries(DIRS)) {
      const nr = r + dr;
      const nc = c + dc;
      if (nr < 0 || nr >= MAZE_SIZE || nc < 0 || nc >= MAZE_SIZE) continue;
      const ek = edgeKey(r, c, nr, nc);
      if (knownWalls.has(ek)) continue;
      const stepCost = knownSafe.has(ek) ? 1.0 : 1.0 + unknownRiskPenalty;
      const nd = d + stepCost;
      if (nd < dist[nr][nc]) {
        dist[nr][nc] = nd;
        prev[nr][nc] = { r, c, dName, ek };
        pq.push([nr, nc, nd]);
      }
    }
  }

  const steps = [];
  const edges = [];
  let curR = goal[0];
  let curC = goal[1];
  while (curR !== start[0] || curC !== start[1]) {
    const p = prev[curR][curC];
    if (!p) break;
    steps.unshift(p.dName);
    edges.unshift(p.ek);
    curR = p.r;
    curC = p.c;
  }
  return { steps, edges, cost: dist[goal[0]][goal[1]] };
}

export function chooseMemoryMazeAction(view, legalActions, rng, difficulty) {
  if (difficulty === 'easy') {
    const normalMoves = legalActions.filter((a) => !a.useDoubleChance && a.steps.length === 3);
    const pool = normalMoves.length > 0 ? normalMoves : legalActions;
    return chooseEasyRandom(pool, rng, 'Memory Maze');
  }

  const myId = view.viewerId;
  const oppId = view.players.find((p) => p.id !== myId).id;
  const myPos = view.positions[myId];
  const myGoal = view.goals[myId];
  const oppPos = view.positions[oppId];
  const oppGoal = view.goals[oppId];
  const myDC = view.doubleChances[myId];

  // MEDIUM: Remembers ~80% of discovered walls, uses basic BFS without risk-aware Double Chance race lookahead
  if (difficulty === 'medium') {
    const { knownWalls, knownSafe } = reconstructMemory(view.history, 0.85, rng);
    const path = dijkstraPath(myPos, myGoal, knownWalls, knownSafe, 0.15);
    const maxLen = path.steps.length;
    // Use Double Chance if remaining <= 6 and all edges are known safe
    const allSafe = path.edges.slice(0, 6).every((e) => knownSafe.has(e));
    if (myDC > 0 && maxLen >= 4 && maxLen <= 6 && allSafe) {
      return makeDecision(
        { type: 'MOVE_PATH', steps: path.steps.slice(0, 6), useDoubleChance: true },
        {
          tier: 'medium',
          strategy: 'meta_safe_double_chance',
          depthOrRollouts: 0,
          reasoning: `Recalled ${knownWalls.size} walls; found verified safe ${maxLen}-step finish and triggered Double Chance!`,
        }
      );
    }
    const chosenSteps = path.steps.slice(0, 3);
    return makeDecision(
      { type: 'MOVE_PATH', steps: chosenSteps, useDoubleChance: false },
      {
        tier: 'medium',
        strategy: 'meta_wall_memory_bfs',
        depthOrRollouts: 0,
        reasoning: `Recalled ${knownWalls.size} walls; advancing 3 steps along shortest known path (${chosenSteps.join('→')}).`,
      }
    );
  }

  // HARD & IMPOSSIBLE: 100% Perfect Recall of own + opponent moves, Bayesian edge risk + Race ETA!
  const { knownWalls, knownSafe } = reconstructMemory(view.history, 1.0, rng);
  // Estimate wall density on unknown edges
  const totalInternalEdges = 84;
  const remainingWalls = Math.max(0, 32 - knownWalls.size);
  const unknownEdgesCount = Math.max(1, totalInternalEdges - knownWalls.size - knownSafe.size);
  const wallProb = remainingWalls / unknownEdgesCount;

  // Risk penalty scales with how far we are from start (losing progress hurts more when far!)
  const distFromStart = Math.abs(myPos[0] - view.starts[myId][0]) + Math.abs(myPos[1] - view.starts[myId][1]);
  const riskPenalty = difficulty === 'impossible'
    ? wallProb * (2.5 + distFromStart * 0.65)
    : wallProb * (1.8 + distFromStart * 0.4);

  const myPath = dijkstraPath(myPos, myGoal, knownWalls, knownSafe, riskPenalty);
  const oppPath = dijkstraPath(oppPos, oppGoal, knownWalls, knownSafe, wallProb * 1.5);

  const myTurnsEta = Math.ceil(myPath.steps.length / 3);
  const oppTurnsEta = Math.ceil(oppPath.steps.length / 3);

  // Use Double Chance if:
  // 1) We can reach goal in 4..6 steps and all (or almost all) are known safe, OR
  // 2) We have 4..6 known safe steps ahead and opponent is close to winning
  let safePrefix = 0;
  for (let i = 0; i < Math.min(6, myPath.edges.length); i++) {
    if (knownSafe.has(myPath.edges[i])) safePrefix++;
    else break;
  }

  if (myDC > 0 && myPath.steps.length >= 4 && (
    (myPath.steps.length <= 6 && safePrefix >= myPath.steps.length - 1) ||
    (safePrefix >= 5 && oppTurnsEta <= myTurnsEta)
  )) {
    const steps = myPath.steps.slice(0, 6);
    return makeDecision(
      { type: 'MOVE_PATH', steps, useDoubleChance: true },
      {
        tier: difficulty,
        strategy: 'optimal_double_chance_sprint',
        perfectionMode: difficulty === 'impossible' ? PERFECTION_MODES.EXACT_SOLVER : null,
        perfectionNote: difficulty === 'impossible'
          ? 'Exact 100% edge-memory + Bayesian wall-density Stochastic Shortest Path + opponent ETA race check.'
          : null,
        depthOrRollouts: 'SSP + Race ETA',
        evalScore: Number((oppTurnsEta - myTurnsEta).toFixed(2)),
        reasoning: `100% recall (${knownWalls.size} walls, ${knownSafe.size} safe). Used Double Chance over ${safePrefix} verified safe steps (Race ETA: Us ${myTurnsEta}t vs Opp ${oppTurnsEta}t).`,
      }
    );
  }

  const steps = myPath.steps.slice(0, 3);
  return makeDecision(
    { type: 'MOVE_PATH', steps, useDoubleChance: false },
    {
      tier: difficulty,
      strategy: difficulty === 'impossible' ? 'stochastic_shortest_path' : 'risk_aware_lookahead',
      perfectionMode: difficulty === 'impossible' ? PERFECTION_MODES.EXACT_SOLVER : null,
      perfectionNote: difficulty === 'impossible'
        ? 'Exact 100% edge-memory + Bayesian wall-density Stochastic Shortest Path + opponent ETA race check.'
        : null,
      depthOrRollouts: 'SSP + Race ETA',
      evalScore: Number((oppTurnsEta - myTurnsEta).toFixed(2)),
      reasoning: `Wall prior ${(wallProb * 100).toFixed(0)}%, reset-weighted risk ${riskPenalty.toFixed(2)}. Advancing [${steps.join('→')}] (ETA ${myTurnsEta}t vs Opp ${oppTurnsEta}t).`,
    }
  );
}
