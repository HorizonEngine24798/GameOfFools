import { createRng, shuffleWithRng } from '../core/rng.js';

const TICKERS = ['TRN', 'MTN', 'AIR', 'PWR', 'BIO', 'FIN'];

export const stormyStockMarketGame = {
  id: 'stormy_stock_market',
  name: 'Stormy Stock Market',
  minPlayers: 7,
  maxPlayers: 16,
  defaultConfig: { startingCash: 10, rounds: 4 },

  createInitialState(players, seed, config = {}) {
    const rng = createRng(seed);
    const prices = Object.fromEntries(TICKERS.map((t) => [t, 5]));
    const newsSchedule = Array.from({ length: config.rounds ?? 4 }, () =>
      Object.fromEntries(TICKERS.map((t) => [t, Math.floor(rng() * 5) - 2]))
    );
    const cash = {};
    const holdings = {};
    const shuffledClues = shuffleWithRng([...TICKERS, ...TICKERS, ...TICKERS], rng);
    const clues = {};
    players.forEach((p, i) => {
      cash[p.id] = config.startingCash ?? 10;
      holdings[p.id] = Object.fromEntries(TICKERS.map((t) => [t, 0]));
      clues[p.id] = shuffledClues[i];
    });
    return {
      gameId: this.id,
      players: players.map((p) => ({ ...p })),
      prices,
      newsSchedule, // SECRET future deltas!
      cash,
      holdings,
      clues,
      round: 1,
      totalRounds: config.rounds ?? 4,
      turnIdx: 0,
      turnPlayerId: players[0].id,
      phase: 'playing',
    };
  },

  getLegalActions(state, playerId) {
    if (state.phase !== 'playing' || state.turnPlayerId !== playerId) return [];
    const acts = [{ type: 'HOLD' }];
    for (const t of TICKERS) {
      if (state.cash[playerId] >= state.prices[t] && state.holdings[playerId][t] < 7) {
        acts.push({ type: 'BUY', ticker: t });
      }
      if (state.holdings[playerId][t] > 0) {
        acts.push({ type: 'SELL', ticker: t });
      }
    }
    return acts;
  },

  applyAction(state, playerId, action) {
    if (state.phase !== 'playing' || state.turnPlayerId !== playerId) throw new Error('Not your turn');
    const cash = { ...state.cash };
    const holdings = { ...state.holdings, [playerId]: { ...state.holdings[playerId] } };

    if (action.type === 'BUY') {
      cash[playerId] -= state.prices[action.ticker];
      holdings[playerId][action.ticker] += 1;
    } else if (action.type === 'SELL') {
      cash[playerId] += state.prices[action.ticker];
      holdings[playerId][action.ticker] -= 1;
    }

    const nextIdx = state.turnIdx + 1;
    if (nextIdx < state.players.length) {
      return {
        nextState: { ...state, cash, holdings, turnIdx: nextIdx, turnPlayerId: state.players[nextIdx].id },
        events: [{ type: action.type, playerId }],
      };
    }

    // End of round: apply news deltas!
    const deltas = state.newsSchedule[state.round - 1];
    const prices = { ...state.prices };
    for (const t of TICKERS) prices[t] = Math.max(1, prices[t] + deltas[t]);
    const finished = state.round >= state.totalRounds;

    return {
      nextState: {
        ...state,
        cash,
        holdings,
        prices,
        round: finished ? state.totalRounds : state.round + 1,
        turnIdx: 0,
        turnPlayerId: finished ? null : state.players[0].id,
        phase: finished ? 'finished' : 'playing',
      },
      events: [{ type: 'MARKET_UPDATE', prices }],
    };
  },

  getPlayerView(state, viewerId) {
    const scores = {};
    for (const p of state.players) {
      if (state.phase === 'finished' || p.id === viewerId) {
        let net = state.cash[p.id];
        for (const t of TICKERS) net += state.holdings[p.id][t] * state.prices[t];
        scores[p.id] = net;
      } else {
        scores[p.id] = '?';
      }
    }
    const clueTicker = viewerId ? state.clues[viewerId] : TICKERS[0];
    const clueDelta = state.newsSchedule[state.round - 1]?.[clueTicker] ?? 0;
    return {
      gameId: state.gameId,
      viewerId,
      players: state.players,
      round: state.round,
      totalRounds: state.totalRounds,
      prices: state.prices,
      myCash: viewerId ? state.cash[viewerId] : 0,
      myHoldings: viewerId ? state.holdings[viewerId] : {},
      myInsiderTip: { ticker: clueTicker, delta: clueDelta },
      scores,
      turnPlayerId: state.turnPlayerId,
      phase: state.phase,
    };
  },

  isTerminal(state) { return state.phase === 'finished'; },

  getResults(state) {
    if (state.phase !== 'finished') return null;
    const scores = {};
    let best = -1;
    for (const p of state.players) {
      let net = state.cash[p.id];
      for (const t of TICKERS) net += state.holdings[p.id][t] * state.prices[t];
      scores[p.id] = net;
      if (net > best) best = net;
    }
    const winners = state.players.filter((p) => scores[p.id] === best).map((p) => p.id);
    return { winners, scores, isDraw: winners.length > 1 };
  },
};
