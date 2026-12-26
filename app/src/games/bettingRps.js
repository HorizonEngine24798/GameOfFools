import { createRng, shuffleWithRng } from '../core/rng.js';

export const RPS_SIGNS = ['rock', 'paper', 'scissors'];

export function rpsOutcome(playerSign, oppSign) {
  if (playerSign === oppSign) return 'draw';
  if (
    (playerSign === 'rock' && oppSign === 'scissors') ||
    (playerSign === 'paper' && oppSign === 'rock') ||
    (playerSign === 'scissors' && oppSign === 'paper')
  ) {
    return 'win';
  }
  return 'lose';
}

function rewardForRound(round) {
  if (round <= 4) return 1;
  if (round <= 8) return 2;
  return 3;
}

export const bettingRpsGame = {
  id: 'betting_rps',
  name: 'Betting Rock Paper Scissors',
  minPlayers: 2,
  maxPlayers: 2,
  defaultConfig: {
    rounds: 10,
    startingChips: 1,
    allowDrawBet: true,
  },

  createInitialState(players, seed, config = {}) {
    const rng = createRng(seed);
    const rounds = config.rounds ?? this.defaultConfig.rounds;
    const startingChips = config.startingChips ?? this.defaultConfig.startingChips;
    const allowDrawBet = config.allowDrawBet ?? this.defaultConfig.allowDrawBet;

    // Generate spectator pool (e.g. biased/random distribution known in aggregate)
    const spectatorQueue = [];
    for (let i = 0; i < rounds; i++) {
      spectatorQueue.push(RPS_SIGNS[Math.floor(rng() * 3)]);
    }
    const poolCounts = { rock: 0, paper: 0, scissors: 0 };
    for (const s of spectatorQueue) poolCounts[s]++;

    const chips = {};
    for (const p of players) chips[p.id] = startingChips;
    const starterIdx = rng() < 0.5 ? 0 : 1;

    return {
      gameId: this.id,
      players: players.map((p) => ({ ...p })),
      rounds,
      round: 1,
      allowDrawBet,
      spectatorQueue, // SECRET order!
      initialPoolCounts: poolCounts,
      revealedSigns: [],
      chips,
      starterIdx,
      subPhase: 'choose_role', // 'choose_role' | 'play_sign' | 'place_bet' | 'finished'
      turnPlayerId: players[starterIdx].id,
      playPlayerId: null,
      betPlayerId: null,
      chosenSign: null,
      history: [],
    };
  },

  getLegalActions(state, playerId) {
    if (state.subPhase === 'finished' || state.turnPlayerId !== playerId) return [];
    if (state.subPhase === 'choose_role') {
      return [
        { type: 'CHOOSE_ROLE', role: 'PLAY' },
        { type: 'CHOOSE_ROLE', role: 'BET' },
      ];
    }
    if (state.subPhase === 'play_sign') {
      return RPS_SIGNS.map((sign) => ({ type: 'PLAY_SIGN', sign }));
    }
    if (state.subPhase === 'place_bet') {
      const myChips = state.chips[playerId];
      if (myChips <= 0) {
        return [{ type: 'PLACE_BET', outcome: 'win', amount: 0 }];
      }
      const outcomes = state.allowDrawBet ? ['win', 'lose', 'draw'] : ['win', 'lose'];
      const amounts = Array.from(new Set([1, Math.min(2, myChips), Math.min(4, myChips), myChips])).sort((a, b) => a - b);
      const actions = [];
      for (const outcome of outcomes) {
        for (const amount of amounts) {
          actions.push({ type: 'PLACE_BET', outcome, amount });
        }
      }
      return actions;
    }
    return [];
  },

  applyAction(state, playerId, action) {
    if (state.subPhase === 'finished' || state.turnPlayerId !== playerId) {
      throw new Error('Not your turn');
    }
    const oppId = state.players.find((p) => p.id !== playerId).id;

    if (state.subPhase === 'choose_role' && action.type === 'CHOOSE_ROLE') {
      const playPlayerId = action.role === 'PLAY' ? playerId : oppId;
      const betPlayerId = action.role === 'BET' ? playerId : oppId;
      return {
        nextState: {
          ...state,
          playPlayerId,
          betPlayerId,
          subPhase: 'play_sign',
          turnPlayerId: playPlayerId,
        },
        events: [{ type: 'ROLE_CHOSEN', playerId, role: action.role }],
      };
    }

    if (state.subPhase === 'play_sign' && action.type === 'PLAY_SIGN') {
      return {
        nextState: {
          ...state,
          chosenSign: action.sign,
          subPhase: 'place_bet',
          turnPlayerId: state.betPlayerId,
        },
        events: [{ type: 'SIGN_LOCKED', playerId }],
      };
    }

    if (state.subPhase === 'place_bet' && action.type === 'PLACE_BET') {
      const specSign = state.spectatorQueue[state.round - 1];
      const outcome = rpsOutcome(state.chosenSign, specSign);
      const chips = { ...state.chips };
      const reward = rewardForRound(state.round);

      if (outcome === 'win') {
        chips[state.playPlayerId] += reward;
      }

      if (action.amount > 0) {
        if (action.outcome === outcome) {
          chips[state.betPlayerId] += action.outcome === 'draw' ? action.amount * 2 : action.amount;
        } else if (outcome !== 'draw' || action.outcome !== 'draw') {
          // In Betting RPS, if bettor bet win/lose and result is draw, bet is returned; otherwise lost!
          if (outcome !== 'draw') {
            chips[state.betPlayerId] -= action.amount;
          }
        }
      }

      const revealedSigns = [...state.revealedSigns, specSign];
      const finished = state.round >= state.rounds;
      const nextStarterIdx = 1 - state.starterIdx;
      const entry = {
        round: state.round,
        playPlayerId: state.playPlayerId,
        betPlayerId: state.betPlayerId,
        chosenSign: state.chosenSign,
        specSign,
        outcome,
        betOutcome: action.outcome,
        betAmount: action.amount,
        reward,
      };

      return {
        nextState: {
          ...state,
          chips,
          revealedSigns,
          round: finished ? state.rounds : state.round + 1,
          starterIdx: nextStarterIdx,
          subPhase: finished ? 'finished' : 'choose_role',
          turnPlayerId: finished ? null : state.players[nextStarterIdx].id,
          playPlayerId: null,
          betPlayerId: null,
          chosenSign: null,
          history: [...state.history, entry],
        },
        events: [{ type: 'ROUND_RESOLVED', entry }],
      };
    }

    throw new Error('Invalid action');
  },

  /**
   * NEVER leaks upcoming spectatorQueue or current hidden chosenSign during place_bet!
   */
  getPlayerView(state, viewerId) {
    const remainingPool = { ...state.initialPoolCounts };
    for (const s of state.revealedSigns) remainingPool[s]--;

    return {
      gameId: state.gameId,
      viewerId,
      players: state.players,
      round: state.round,
      rounds: state.rounds,
      rewardThisRound: rewardForRound(state.round),
      allowDrawBet: state.allowDrawBet,
      initialPool: { ...state.initialPoolCounts },
      remainingPool,
      revealedSigns: state.revealedSigns.slice(),
      chips: { ...state.chips },
      subPhase: state.subPhase,
      turnPlayerId: state.turnPlayerId,
      starterId: state.players[state.starterIdx]?.id ?? null,
      playPlayerId: state.playPlayerId,
      betPlayerId: state.betPlayerId,
      chosenSign: state.playPlayerId === viewerId || state.subPhase === 'finished' ? state.chosenSign : null,
      history: state.history.slice(-6),
    };
  },

  isTerminal(state) {
    return state.subPhase === 'finished';
  },

  getResults(state) {
    if (state.subPhase !== 'finished') return null;
    const [p0, p1] = state.players;
    const c0 = state.chips[p0.id];
    const c1 = state.chips[p1.id];
    const winners = c0 > c1 ? [p0.id] : c1 > c0 ? [p1.id] : [p0.id, p1.id];
    return { winners, scores: { ...state.chips }, isDraw: c0 === c1 };
  },
};
