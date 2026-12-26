import { createRng, shuffleWithRng } from '../core/rng.js';

export const SYMBOLS = ['sun', 'moon', 'star'];

export const sunMoonStarGame = {
  id: 'sun_moon_star',
  name: 'Sun, Moon, and Star',
  minPlayers: 2,
  maxPlayers: 2,
  defaultConfig: { startingChips: 4, rounds: 8 },

  createInitialState(players, seed, config = {}) {
    const rng = createRng(seed);
    const rounds = config.rounds ?? 8;
    const cups = [];
    for (let i = 0; i < rounds; i++) cups.push(SYMBOLS[Math.floor(rng() * 3)]);
    const poolCounts = { sun: 0, moon: 0, star: 0 };
    for (const s of cups) poolCounts[s]++;

    const chips = {};
    for (const p of players) chips[p.id] = config.startingChips ?? 4;
    const starterIdx = rng() < 0.5 ? 0 : 1;

    return {
      gameId: this.id,
      players: players.map((p) => ({ ...p })),
      round: 1,
      rounds,
      cups, // SECRET!
      initialPool: poolCounts,
      revealed: [],
      chips,
      starterIdx,
      turnPlayerId: players[starterIdx].id,
      firstBet: null,
      phase: 'playing',
      history: [],
    };
  },

  getLegalActions(state, playerId) {
    if (state.phase !== 'playing' || state.turnPlayerId !== playerId) return [];
    const myChips = state.chips[playerId];
    const oppId = state.players.find((p) => p.id !== playerId).id;
    const oppChips = state.chips[oppId];

    if (!state.firstBet) {
      const maxBet = Math.max(1, Math.min(myChips, Math.floor(oppChips / 2) || 1));
      const acts = [];
      for (const sym of SYMBOLS) {
        for (let amt = 1; amt <= Math.min(maxBet, 3); amt++) {
          acts.push({ type: 'BET', symbol: sym, amount: amt });
        }
      }
      return acts;
    }

    // Second player must bet >= 2 * firstBet (or all-in if fewer chips)
    const minBet = Math.min(myChips, state.firstBet.amount * 2);
    const acts = [];
    for (const sym of SYMBOLS) {
      if (sym === state.firstBet.symbol) continue;
      acts.push({ type: 'BET', symbol: sym, amount: minBet });
    }
    return acts;
  },

  applyAction(state, playerId, action) {
    if (state.phase !== 'playing' || state.turnPlayerId !== playerId) throw new Error('Not your turn');
    const oppId = state.players.find((p) => p.id !== playerId).id;

    if (!state.firstBet) {
      return {
        nextState: { ...state, firstBet: { playerId, symbol: action.symbol, amount: action.amount }, turnPlayerId: oppId },
        events: [{ type: 'FIRST_BET', playerId, symbol: action.symbol, amount: action.amount }],
      };
    }

    const cup = state.cups[state.round - 1];
    const chips = { ...state.chips };
    const b1 = state.firstBet;
    const b2 = { playerId, symbol: action.symbol, amount: action.amount };

    for (const b of [b1, b2]) {
      if (b.symbol === cup) chips[b.playerId] += b.amount * 2; // 3x total return (net +2x)
      else chips[b.playerId] = Math.max(0, chips[b.playerId] - b.amount);
    }

    const revealed = [...state.revealed, cup];
    const finished = state.round >= state.rounds || chips[b1.playerId] <= 0 || chips[b2.playerId] <= 0;
    const nextStarterIdx = 1 - state.starterIdx;

    return {
      nextState: {
        ...state,
        chips,
        revealed,
        round: finished ? state.round : state.round + 1,
        starterIdx: nextStarterIdx,
        firstBet: null,
        turnPlayerId: finished ? null : state.players[nextStarterIdx].id,
        phase: finished ? 'finished' : 'playing',
        history: [...state.history, { round: state.round, cup, b1, b2 }],
      },
      events: [{ type: 'CUP_REVEALED', cup }],
    };
  },

  getPlayerView(state, viewerId) {
    const remainingPool = { ...state.initialPool };
    for (const s of state.revealed) remainingPool[s]--;
    return {
      gameId: state.gameId,
      viewerId,
      players: state.players,
      round: state.round,
      rounds: state.rounds,
      initialPool: { ...state.initialPool },
      remainingPool,
      chips: { ...state.chips },
      scores: { ...state.chips },
      firstBet: state.firstBet,
      turnPlayerId: state.turnPlayerId,
      phase: state.phase,
      history: state.history.slice(-6),
    };
  },

  isTerminal(state) { return state.phase === 'finished'; },

  getResults(state) {
    if (state.phase !== 'finished') return null;
    const [p0, p1] = state.players;
    const c0 = state.chips[p0.id], c1 = state.chips[p1.id];
    const winners = c0 > c1 ? [p0.id] : c1 > c0 ? [p1.id] : [p0.id, p1.id];
    return { winners, scores: { ...state.chips }, isDraw: c0 === c1 };
  },
};
