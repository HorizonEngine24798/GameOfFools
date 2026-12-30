import { createRng, shuffleWithRng } from '../core/rng.js';

function makeSmartDefaultSchedule(rng, totalChips = 30) {
  const queue = shuffleWithRng([0, 1, 2, 3, 4, 5, 6, 7, 8, 9], rng);
  const alloc = Array(10).fill(1);
  let rem = totalChips - 10;
  // Weight chips toward higher tiles + 1 bluff slot
  const bluffSlot = queue.findIndex((t) => t <= 2);
  while (rem > 0) {
    const idx = Math.floor(rng() * 10);
    if (queue[idx] >= 6 || idx === bluffSlot || rng() < 0.25) {
      const add = Math.min(rem, 1 + Math.floor(rng() * 3));
      alloc[idx] += add;
      rem -= add;
    }
  }
  return { queue, alloc };
}

export const bettingBlackAndWhiteGame = {
  id: 'betting_black_and_white',
  name: 'Betting Black and White',
  minPlayers: 2,
  maxPlayers: 2,
  defaultConfig: { startingChips: 30 },

  createInitialState(players, seed, config = {}) {
    const rng = createRng(seed);
    const startingChips = config.startingChips ?? 30;
    const queues = {};
    const allocs = {};
    const wonChips = {};
    const setupLocked = {};

    for (const p of players) {
      const def = makeSmartDefaultSchedule(rng, startingChips);
      queues[p.id] = def.queue;
      allocs[p.id] = def.alloc;
      wonChips[p.id] = 0;
      setupLocked[p.id] = false;
    }

    return {
      gameId: this.id,
      startingChips,
      players: players.map((p) => ({ ...p })),
      round: 1,
      totalRounds: 10,
      queues,
      allocs,
      wonChips,
      setupLocked,
      subPhase: 'setup', // 'setup' -> 'match'
      autoReveal: false,
      turnPlayerId: players[0].id,
      phase: 'playing',
      history: [],
    };
  },

  _prepareRound(players, allocs, round) {
    const rIdx = round - 1;
    const p0 = players[0].id;
    const p1 = players[1].id;
    const b0 = allocs[p0][rIdx];
    const b1 = allocs[p1][rIdx];
    if (b0 === b1) {
      return { autoReveal: true, turnPlayerId: p0 };
    }
    return { autoReveal: false, turnPlayerId: b0 < b1 ? p0 : p1 };
  },

  _maxBorrowable(state, pid, rIdx) {
    let extra = state.wonChips[pid];
    for (let k = rIdx + 1; k < 10; k++) {
      extra += Math.max(0, state.allocs[pid][k] - 1);
    }
    return extra;
  },

  getLegalActions(state, playerId) {
    if (state.phase !== 'playing' || state.turnPlayerId !== playerId) return [];
    if (state.subPhase === 'setup') {
      return [{ type: 'LOCK_SETUP', queue: state.queues[playerId], alloc: state.allocs[playerId] }];
    }
    if (state.autoReveal) return [{ type: 'REVEAL' }];
    const rIdx = state.round - 1;
    const oppId = state.players.find((p) => p.id !== playerId).id;
    const needed = state.allocs[oppId][rIdx] - state.allocs[playerId][rIdx];
    const acts = [{ type: 'FOLD' }];
    if (this._maxBorrowable(state, playerId, rIdx) >= needed) {
      acts.push({ type: 'MATCH_BET' });
    }
    return acts;
  },

  applyAction(state, playerId, action) {
    if (state.phase !== 'playing' || state.turnPlayerId !== playerId) throw new Error('Not your turn');
    const oppId = state.players.find((p) => p.id !== playerId).id;

    if (state.subPhase === 'setup' && action.type === 'LOCK_SETUP') {
      const q = action.queue || state.queues[playerId];
      const a = action.alloc || state.allocs[playerId];
      const sum = a.reduce((s, x) => s + x, 0);
      const validTiles = q.length === 10 && new Set(q).size === 10 && q.every((t) => t >= 0 && t <= 9);
      const validAlloc = a.length === 10 && sum === state.startingChips && a.every((x) => x >= 1);
      if (!validTiles || !validAlloc) throw new Error(`Invalid tile schedule or ${state.startingChips}-chip allocation`);

      const queues = { ...state.queues, [playerId]: q.slice() };
      const allocs = { ...state.allocs, [playerId]: a.slice() };
      const setupLocked = { ...state.setupLocked, [playerId]: true };
      const bothLocked = state.players.every((p) => setupLocked[p.id]);
      if (!bothLocked) {
        return {
          nextState: { ...state, queues, allocs, setupLocked, turnPlayerId: oppId },
          events: [{ type: 'SETUP_LOCKED', playerId }],
        };
      }
      const prep = this._prepareRound(state.players, allocs, 1);
      return {
        nextState: {
          ...state,
          queues,
          allocs,
          setupLocked,
          subPhase: 'match',
          autoReveal: prep.autoReveal,
          turnPlayerId: prep.turnPlayerId,
        },
        events: [{ type: 'MATCH_STARTED' }],
      };
    }

    const rIdx = state.round - 1;
    const [p0, p1] = state.players.map((p) => p.id);
    const t0 = state.queues[p0][rIdx];
    const t1 = state.queues[p1][rIdx];
    const allocs = { [p0]: state.allocs[p0].slice(), [p1]: state.allocs[p1].slice() };
    const b0 = allocs[p0][rIdx];
    const b1 = allocs[p1][rIdx];
    const wonChips = { ...state.wonChips };
    let winnerId = null;
    let revealed = false;

    if (action.type === 'FOLD') {
      wonChips[oppId] += b0 + b1;
      winnerId = oppId;
    } else {
      revealed = true;
      const highBet = Math.max(b0, b1);
      let need = highBet - allocs[playerId][rIdx];
      if (need > 0) {
        // Deduct from wonChips first, then borrow from future slots (keeping >=1 per slot)
        const fromWon = Math.min(wonChips[playerId], need);
        wonChips[playerId] -= fromWon;
        need -= fromWon;
        for (let k = rIdx + 1; k < 10 && need > 0; k++) {
          const avail = allocs[playerId][k] - 1;
          if (avail > 0) {
            const take = Math.min(avail, need);
            allocs[playerId][k] -= take;
            need -= take;
          }
        }
        allocs[playerId][rIdx] = highBet;
      }
      const pot = highBet * 2;
      if (t0 > t1) { wonChips[p0] += pot; winnerId = p0; }
      else if (t1 > t0) { wonChips[p1] += pot; winnerId = p1; }
      else { wonChips[p0] += highBet; wonChips[p1] += highBet; }
    }

    const finished = state.round >= state.totalRounds;
    const nextRound = finished ? state.round : state.round + 1;
    const prep = finished ? { autoReveal: false, turnPlayerId: null } : this._prepareRound(state.players, allocs, nextRound);

    return {
      nextState: {
        ...state,
        allocs,
        wonChips,
        round: nextRound,
        phase: finished ? 'finished' : 'playing',
        turnPlayerId: prep.turnPlayerId,
        autoReveal: prep.autoReveal,
        history: [
          ...state.history,
          { round: state.round, b0, b1, folded: action.type === 'FOLD', revealed, winnerId, tiles: { [p0]: t0, [p1]: t1 } },
        ],
      },
      events: [{ type: 'ROUND_RESOLVED', round: state.round, winnerId }],
    };
  },

  getPlayerView(state, viewerId) {
    const rIdx = state.round - 1;
    const oppSchedule = {};
    for (const p of state.players) {
      oppSchedule[p.id] = state.queues[p.id].map((t, idx) => ({
        color: t % 2 === 0 ? 'black' : 'white',
        bet: state.allocs[p.id][idx],
        tile: p.id === viewerId || state.phase === 'finished' || (idx < state.history.length && state.history[idx].revealed)
          ? t
          : null,
      }));
    }
    return {
      gameId: state.gameId,
      viewerId,
      startingChips: state.startingChips,
      players: state.players,
      subPhase: state.subPhase,
      round: state.round,
      totalRounds: state.totalRounds,
      myQueue: viewerId ? state.queues[viewerId].slice() : null,
      myAllocs: viewerId ? state.allocs[viewerId].slice() : null,
      schedule: oppSchedule,
      currentBets: Object.fromEntries(state.players.map((p) => [p.id, state.allocs[p.id][rIdx]])),
      currentColors: Object.fromEntries(state.players.map((p) => [p.id, state.queues[p.id][rIdx] % 2 === 0 ? 'black' : 'white'])),
      wonChips: { ...state.wonChips },
      scores: { ...state.wonChips },
      autoReveal: state.autoReveal,
      turnPlayerId: state.turnPlayerId,
      phase: state.phase,
      history: state.history.map((h) => ({
        ...h,
        tiles: state.phase === 'finished' || h.revealed ? h.tiles : { [viewerId]: h.tiles[viewerId] },
      })),
    };
  },

  isTerminal(state) { return state.phase === 'finished'; },

  getResults(state) {
    if (state.phase !== 'finished') return null;
    const [p0, p1] = state.players;
    const s0 = state.wonChips[p0.id];
    const s1 = state.wonChips[p1.id];
    const winners = s0 > s1 ? [p0.id] : s1 > s0 ? [p1.id] : [p0.id, p1.id];
    return { winners, scores: { ...state.wonChips }, isDraw: s0 === s1 };
  },
};
