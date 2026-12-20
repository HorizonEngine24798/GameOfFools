import { createRng, shuffleWithRng } from '../core/rng.js';

export const MAZE_SIZE = 7;

export function edgeKey(r1, c1, r2, c2) {
  if (r1 < r2 || (r1 === r2 && c1 < c2)) return `${r1},${c1}-${r2},${c2}`;
  return `${r2},${c2}-${r1},${c1}`;
}

function bfsDistance(walls, start, goal) {
  const queue = [[start[0], start[1], 0]];
  const visited = new Set([`${start[0]},${start[1]}`]);
  while (queue.length > 0) {
    const [r, c, d] = queue.shift();
    if (r === goal[0] && c === goal[1]) return d;
    for (const [dr, dc] of [[-1,0],[1,0],[0,-1],[0,1]]) {
      const nr = r + dr;
      const nc = c + dc;
      if (nr < 0 || nr >= MAZE_SIZE || nc < 0 || nc >= MAZE_SIZE) continue;
      if (walls.has(edgeKey(r, c, nr, nc))) continue;
      const k = `${nr},${nc}`;
      if (!visited.has(k)) {
        visited.add(k);
        queue.push([nr, nc, d + 1]);
      }
    }
  }
  return Infinity;
}

function generateSymmetricMaze(rng, targetWalls = 32) {
  const allEdges = [];
  for (let r = 0; r < MAZE_SIZE; r++) {
    for (let c = 0; c < MAZE_SIZE; c++) {
      if (r + 1 < MAZE_SIZE) allEdges.push(edgeKey(r, c, r + 1, c));
      if (c + 1 < MAZE_SIZE) allEdges.push(edgeKey(r, c, r, c + 1));
    }
  }

  for (let attempt = 0; attempt < 50; attempt++) {
    const shuffled = shuffleWithRng(allEdges, rng);
    const walls = new Set();
    for (const e of shuffled) {
      if (walls.size >= targetWalls) break;
      walls.add(e);
      const d0 = bfsDistance(walls, [6, 0], [0, 6]);
      const d1 = bfsDistance(walls, [6, 6], [0, 0]);
      if (d0 === Infinity || d1 === Infinity) {
        walls.delete(e);
      }
    }
    const d0 = bfsDistance(walls, [6, 0], [0, 6]);
    const d1 = bfsDistance(walls, [6, 6], [0, 0]);
    if (walls.size === targetWalls && Math.abs(d0 - d1) <= 2) {
      return { walls: Array.from(walls), shortestPaths: { p1: d0, p2: d1 } };
    }
  }

  // Guaranteed fallback
  return { walls: [], shortestPaths: { p1: 12, p2: 12 } };
}

export const DIRS = {
  U: [-1, 0],
  D: [1, 0],
  L: [0, -1],
  R: [0, 1],
};

export const memoryMazeGame = {
  id: 'memory_maze',
  name: 'Memory Maze',
  minPlayers: 2,
  maxPlayers: 2,
  defaultConfig: {
    wallCount: 32,
    doubleChances: 2,
  },

  createInitialState(players, seed, config = {}) {
    const rng = createRng(seed);
    const wallCount = config.wallCount ?? this.defaultConfig.wallCount;
    const doubleChances = config.doubleChances ?? this.defaultConfig.doubleChances;
    const { walls } = generateSymmetricMaze(rng, wallCount);
    const [p0, p1] = players;
    const starterIdx = rng() < 0.5 ? 0 : 1;

    return {
      gameId: this.id,
      players: players.map((p) => ({ ...p })),
      walls, // SECRET!
      starts: { [p0.id]: [6, 0], [p1.id]: [6, 6] },
      goals: { [p0.id]: [0, 6], [p1.id]: [0, 0] },
      positions: { [p0.id]: [6, 0], [p1.id]: [6, 6] },
      doubleChances: { [p0.id]: doubleChances, [p1.id]: doubleChances },
      turnPlayerId: players[starterIdx].id,
      turnCount: 1,
      winnerId: null,
      phase: 'playing',
      history: [], // public movement & wall-hit log
    };
  },

  getLegalActions(state, playerId) {
    if (state.phase !== 'playing' || state.turnPlayerId !== playerId) return [];
    const actions = [];
    const [sr, sc] = state.positions[playerId];
    const [gr, gc] = state.goals[playerId];

    // Generate representative 1..3 step paths (and 4..6 if doubleChance > 0)
    // To keep action space clean, we allow any valid in-bounds path of length 1..3 (no immediate backtrack)
    function dfs(r, c, path, maxLen, useDC) {
      if (path.length > 0) {
        actions.push({ type: 'MOVE_PATH', steps: path.slice(), useDoubleChance: useDC });
      }
      if (r === gr && c === gc) return;
      if (path.length >= maxLen) return;
      for (const [dName, [dr, dc]] of Object.entries(DIRS)) {
        const nr = r + dr;
        const nc = c + dc;
        if (nr < 0 || nr >= MAZE_SIZE || nc < 0 || nc >= MAZE_SIZE) continue;
        // Avoid immediate 180° reversal
        const prev = path[path.length - 1];
        if ((prev === 'U' && dName === 'D') || (prev === 'D' && dName === 'U') ||
            (prev === 'L' && dName === 'R') || (prev === 'R' && dName === 'L')) continue;
        path.push(dName);
        dfs(nr, nc, path, maxLen, useDC);
        path.pop();
      }
    }

    dfs(sr, sc, [], 3, false);
    if (state.doubleChances[playerId] > 0) {
      // Only include 4..6 step paths for double chance
      const all46 = [];
      function dfsDC(r, c, path) {
        if (path.length >= 4 || (r === gr && c === gc && path.length > 0)) {
          all46.push({ type: 'MOVE_PATH', steps: path.slice(), useDoubleChance: true });
        }
        if (r === gr && c === gc) return;
        if (path.length >= 6) return;
        for (const [dName, [dr, dc]] of Object.entries(DIRS)) {
          const nr = r + dr;
          const nc = c + dc;
          if (nr < 0 || nr >= MAZE_SIZE || nc < 0 || nc >= MAZE_SIZE) continue;
          const prev = path[path.length - 1];
          if ((prev === 'U' && dName === 'D') || (prev === 'D' && dName === 'U') ||
              (prev === 'L' && dName === 'R') || (prev === 'R' && dName === 'L')) continue;
          path.push(dName);
          dfsDC(nr, nc, path);
          path.pop();
        }
      }
      dfsDC(sr, sc, []);
      // Cap DC action list if huge
      for (let i = 0; i < Math.min(all46.length, 150); i++) actions.push(all46[i]);
    }
    return actions;
  },

  applyAction(state, playerId, action) {
    if (state.phase !== 'playing' || state.turnPlayerId !== playerId) {
      throw new Error('Not your turn');
    }
    if (action.type !== 'MOVE_PATH' || !action.steps || action.steps.length === 0) {
      throw new Error('Invalid move path');
    }
    const maxSteps = action.useDoubleChance ? 6 : 3;
    if (action.steps.length > maxSteps) throw new Error('Too many steps');
    if (action.useDoubleChance && state.doubleChances[playerId] <= 0) {
      throw new Error('No Double Chances left');
    }

    const wallSet = new Set(state.walls);
    let [r, c] = state.positions[playerId];
    const [gr, gc] = state.goals[playerId];
    const oppId = state.players.find((p) => p.id !== playerId).id;

    const traversedEdges = [];
    let hitWallEdge = null;
    let reachedGoal = false;

    for (const dName of action.steps) {
      const [dr, dc] = DIRS[dName];
      const nr = r + dr;
      const nc = c + dc;
      if (nr < 0 || nr >= MAZE_SIZE || nc < 0 || nc >= MAZE_SIZE) {
        throw new Error('Out of bounds');
      }
      const ek = edgeKey(r, c, nr, nc);
      if (wallSet.has(ek)) {
        hitWallEdge = ek;
        break;
      }
      traversedEdges.push(ek);
      r = nr;
      c = nc;
      if (r === gr && c === gc) {
        reachedGoal = true;
        break;
      }
    }

    const nextPos = hitWallEdge ? state.starts[playerId].slice() : [r, c];
    const nextDC = {
      ...state.doubleChances,
      [playerId]: action.useDoubleChance
        ? state.doubleChances[playerId] - 1
        : state.doubleChances[playerId],
    };

    const logEntry = {
      turn: state.turnCount,
      playerId,
      from: state.positions[playerId].slice(),
      to: nextPos.slice(),
      traversedEdges,
      hitWallEdge,
      useDoubleChance: Boolean(action.useDoubleChance),
    };

    const finished = reachedGoal || state.turnCount >= 100;
    const winnerId = reachedGoal ? playerId : null;

    return {
      nextState: {
        ...state,
        positions: { ...state.positions, [playerId]: nextPos },
        doubleChances: nextDC,
        turnPlayerId: finished ? null : oppId,
        turnCount: state.turnCount + 1,
        winnerId,
        phase: finished ? 'finished' : 'playing',
        history: [...state.history, logEntry],
      },
      events: [
        {
          type: hitWallEdge ? 'WALL_HIT' : 'MOVED',
          playerId,
          to: nextPos,
          hitWallEdge,
          reachedGoal,
        },
      ],
    };
  },

  /**
   * NEVER leaks hidden `walls` until game is finished!
   */
  getPlayerView(state, viewerId) {
    return {
      gameId: state.gameId,
      viewerId,
      players: state.players,
      starts: state.starts,
      goals: state.goals,
      positions: state.positions,
      doubleChances: state.doubleChances,
      turnPlayerId: state.turnPlayerId,
      turnCount: state.turnCount,
      winnerId: state.winnerId,
      phase: state.phase,
      history: state.history,
      walls: state.phase === 'finished' ? state.walls : null,
    };
  },

  isTerminal(state) {
    return state.phase === 'finished';
  },

  getResults(state) {
    if (state.phase !== 'finished') return null;
    const [p0, p1] = state.players;
    if (!state.winnerId) {
      return { winners: [p0.id, p1.id], scores: { [p0.id]: 0.5, [p1.id]: 0.5 }, isDraw: true };
    }
    const loserId = state.winnerId === p0.id ? p1.id : p0.id;
    return { winners: [state.winnerId], scores: { [state.winnerId]: 1, [loserId]: 0 }, isDraw: false };
  },
};
