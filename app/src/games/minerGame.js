import { createRng, shuffleWithRng } from '../core/rng.js';

function buildBag(rng) {
  const bag = [];
  for (let i = 0; i < 6; i++) bag.push({ type: 'gold', pts: 3 });
  for (let i = 0; i < 8; i++) bag.push({ type: 'silver', pts: 2 });
  for (let i = 0; i < 10; i++) bag.push({ type: 'bronze', pts: 1 });
  for (let i = 0; i < 4; i++) bag.push({ type: 'bomb', pts: 0 });
  return shuffleWithRng(bag, rng);
}

export const minerGame = {
  id: 'miner_game',
  name: 'Miner Game',
  minPlayers: 7,
  maxPlayers: 16,
  defaultConfig: { rounds: 4 },

  createInitialState(players, seed, config = {}) {
    const rng = createRng(seed);
    const scores = {};
    const roundHaul = {};
    const bombs = {};
    const stopped = {};
    for (const p of players) {
      scores[p.id] = 0;
      roundHaul[p.id] = 0;
      bombs[p.id] = 0;
      stopped[p.id] = false;
    }
    return {
      gameId: this.id,
      seed,
      rngStep: 0,
      players: players.map((p) => ({ ...p })),
      bag: buildBag(rng),
      round: 1,
      totalRounds: config.rounds ?? 4,
      scores,
      roundHaul,
      bombs,
      stopped,
      turnIdx: 0,
      turnPlayerId: players[0].id,
      phase: 'playing',
    };
  },

  getLegalActions(state, playerId) {
    if (state.phase !== 'playing' || state.turnPlayerId !== playerId) return [];
    const acts = [{ type: 'BANK' }];
    if (state.bag.length > 0 && state.bombs[playerId] < 3) acts.push({ type: 'DRAW' });
    return acts;
  },

  applyAction(state, playerId, action) {
    if (state.phase !== 'playing' || state.turnPlayerId !== playerId) throw new Error('Not your turn');
    const bag = state.bag.slice();
    const roundHaul = { ...state.roundHaul };
    const bombs = { ...state.bombs };
    const stopped = { ...state.stopped };
    const scores = { ...state.scores };

    if (action.type === 'BANK') {
      scores[playerId] += roundHaul[playerId];
      roundHaul[playerId] = 0;
      stopped[playerId] = true;
    } else if (action.type === 'DRAW') {
      const item = bag.pop();
      if (item.type === 'bomb') {
        bombs[playerId] += 1;
        if (bombs[playerId] >= 3) {
          roundHaul[playerId] = 0;
          stopped[playerId] = true;
        }
      } else {
        roundHaul[playerId] += item.pts;
      }
    }

    let nextIdx = (state.turnIdx + 1) % state.players.length;
    let guard = 0;
    while (stopped[state.players[nextIdx].id] && guard++ < state.players.length) {
      nextIdx = (nextIdx + 1) % state.players.length;
    }

    const allStopped = state.players.every((p) => stopped[p.id]) || bag.length === 0;
    if (!allStopped) {
      return {
        nextState: { ...state, bag, roundHaul, bombs, stopped, scores, turnIdx: nextIdx, turnPlayerId: state.players[nextIdx].id },
        events: [{ type: action.type, playerId }],
      };
    }

    // End of round: bank any remaining unbusted hauls
    for (const p of state.players) {
      if (bombs[p.id] < 3) scores[p.id] += roundHaul[p.id];
      roundHaul[p.id] = 0;
      bombs[p.id] = 0;
      stopped[p.id] = false;
    }

    const finished = state.round >= state.totalRounds;
    const rng = createRng(state.seed + (state.rngStep + 1) * 3191);
    return {
      nextState: {
        ...state,
        bag: finished ? [] : buildBag(rng),
        roundHaul,
        bombs,
        stopped,
        scores,
        round: finished ? state.totalRounds : state.round + 1,
        turnIdx: 0,
        turnPlayerId: finished ? null : state.players[0].id,
        phase: finished ? 'finished' : 'playing',
        rngStep: state.rngStep + 1,
      },
      events: [{ type: 'ROUND_END' }],
    };
  },

  getPlayerView(state, viewerId) {
    return {
      gameId: state.gameId,
      viewerId,
      players: state.players,
      round: state.round,
      totalRounds: state.totalRounds,
      bagRemaining: state.bag.length,
      roundHaul: { ...state.roundHaul },
      bombs: { ...state.bombs },
      scores: { ...state.scores },
      turnPlayerId: state.turnPlayerId,
      phase: state.phase,
    };
  },

  isTerminal(state) { return state.phase === 'finished'; },

  getResults(state) {
    if (state.phase !== 'finished') return null;
    let best = -1;
    for (const p of state.players) if (state.scores[p.id] > best) best = state.scores[p.id];
    const winners = state.players.filter((p) => state.scores[p.id] === best).map((p) => p.id);
    return { winners, scores: { ...state.scores }, isDraw: winners.length > 1 };
  },
};
