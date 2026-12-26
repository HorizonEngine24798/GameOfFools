import { createRng, shuffleWithRng } from '../core/rng.js';

const HORSES = ['A', 'B', 'C', 'D', 'E'];

export const scammingHorseRaceGame = {
  id: 'scamming_horse_race',
  name: 'Scamming Horse Race',
  minPlayers: 7,
  maxPlayers: 16,
  defaultConfig: { rounds: 3 },

  createInitialState(players, seed, config = {}) {
    const rng = createRng(seed);
    const ranking = shuffleWithRng(HORSES, rng); // ranking[0] = 1st place!
    const clues = {};
    const chips = {};
    const shuffledPlayers = shuffleWithRng(players.map((p) => p.id), rng);
    players.forEach((p) => {
      chips[p.id] = 10;
      const clueIdx = shuffledPlayers.indexOf(p.id);
      const h = ranking[clueIdx % 5];
      const rank = ranking.indexOf(h) + 1;
      clues[p.id] = rank <= 2 ? `Horse ${h} finishes Top 2` : `Horse ${h} does NOT win 1st`;
    });

    return {
      gameId: this.id,
      players: players.map((p) => ({ ...p })),
      ranking, // SECRET!
      clues,
      chips,
      bets: {},
      raceHistory: [],
      round: 1,
      totalRounds: config.rounds ?? 3,
      turnIdx: 0,
      turnPlayerId: players[0].id,
      phase: 'playing',
    };
  },

  getLegalActions(state, playerId) {
    if (state.phase !== 'playing' || state.turnPlayerId !== playerId) return [];
    const amt = Math.min(3, state.chips[playerId]);
    return HORSES.map((horse) => ({ type: 'BET_HORSE', horse, amount: amt }));
  },

  applyAction(state, playerId, action) {
    if (state.phase !== 'playing' || state.turnPlayerId !== playerId) throw new Error('Not your turn');
    const bets = { ...state.bets, [playerId]: action };
    const nextIdx = state.turnIdx + 1;
    if (nextIdx < state.players.length) {
      return {
        nextState: { ...state, bets, turnIdx: nextIdx, turnPlayerId: state.players[nextIdx].id },
        events: [{ type: 'BET_PLACED', playerId }],
      };
    }

    const winnerHorse = state.ranking[0];
    const secondHorse = state.ranking[1];
    const chips = { ...state.chips };
    for (const p of state.players) {
      const b = bets[p.id];
      if (b.horse === winnerHorse) chips[p.id] += b.amount * 3;
      else if (b.horse === secondHorse) chips[p.id] += b.amount;
      else chips[p.id] = Math.max(0, chips[p.id] - b.amount);
    }

    const finished = state.round >= state.totalRounds;
    const roundBetsSummary = Object.fromEntries(
      state.players.map((p) => [p.id, { horse: bets[p.id].horse, amount: bets[p.id].amount }])
    );
    return {
      nextState: {
        ...state,
        chips,
        bets: {},
        raceHistory: [...(state.raceHistory || []), { round: state.round, bets: roundBetsSummary }],
        round: finished ? state.totalRounds : state.round + 1,
        turnIdx: 0,
        turnPlayerId: finished ? null : state.players[0].id,
        phase: finished ? 'finished' : 'playing',
      },
      events: [{ type: 'RACE_FINISHED', winnerHorse }],
    };
  },

  getPlayerView(state, viewerId) {
    return {
      gameId: state.gameId,
      viewerId,
      players: state.players,
      round: state.round,
      totalRounds: state.totalRounds,
      myClue: viewerId ? state.clues[viewerId] : '',
      raceHistory: state.raceHistory || [],
      trueRanking: state.phase === 'finished' ? state.ranking : null,
      chips: { ...state.chips },
      scores: { ...state.chips },
      turnPlayerId: state.turnPlayerId,
      phase: state.phase,
    };
  },

  isTerminal(state) { return state.phase === 'finished'; },

  getResults(state) {
    if (state.phase !== 'finished') return null;
    let best = -1;
    for (const p of state.players) if (state.chips[p.id] > best) best = state.chips[p.id];
    const winners = state.players.filter((p) => state.chips[p.id] === best).map((p) => p.id);
    return { winners, scores: { ...state.chips }, isDraw: winners.length > 1 };
  },
};
