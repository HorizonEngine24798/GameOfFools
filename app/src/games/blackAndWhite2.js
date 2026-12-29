import { createRng } from '../core/rng.js';

export function computeLampStage(pts) {
  if (pts <= 0) return 0;
  if (pts >= 80) return 5;
  if (pts >= 60) return 4;
  if (pts >= 40) return 3;
  if (pts >= 20) return 2;
  return 1;
}

export const blackAndWhite2Game = {
  id: 'black_and_white_2',
  name: 'Black and White 2',
  minPlayers: 2,
  maxPlayers: 2,
  defaultConfig: { startingPoints: 99, totalRounds: 9 },

  createInitialState(players, seed, config = {}) {
    const rng = createRng(seed);
    const startingPoints = config.startingPoints ?? 99;
    const totalRounds = config.totalRounds ?? 9;
    const points = {};
    const wins = {};
    for (const p of players) {
      points[p.id] = startingPoints;
      wins[p.id] = 0;
    }
    const starterIdx = rng() < 0.5 ? 0 : 1;
    return {
      gameId: this.id,
      players: players.map((p) => ({ ...p })),
      round: 1,
      totalRounds,
      tiebreak: false,
      points,
      wins,
      starterId: players[starterIdx].id,
      turnPlayerId: players[starterIdx].id,
      currentPlay: null,
      history: [],
      phase: 'playing',
      winnerId: null,
    };
  },

  getLegalActions(state, playerId) {
    if (state.phase !== 'playing' || state.turnPlayerId !== playerId) return [];
    const rem = state.points[playerId];
    const actions = [];
    for (let amt = 0; amt <= rem; amt++) {
      actions.push({ type: 'BID_POINTS', amount: amt });
    }
    return actions;
  },

  applyAction(state, playerId, action) {
    if (state.phase !== 'playing' || state.turnPlayerId !== playerId) throw new Error('Not your turn');
    const amt = Number(action.amount);
    if (!Number.isInteger(amt) || amt < 0 || amt > state.points[playerId]) throw new Error('Invalid bid');
    const color = amt <= 9 ? 'black' : 'white';
    const nextPoints = { ...state.points, [playerId]: state.points[playerId] - amt };
    const oppId = state.players.find((p) => p.id !== playerId).id;

    if (!state.currentPlay) {
      return {
        nextState: {
          ...state,
          points: nextPoints,
          turnPlayerId: oppId,
          currentPlay: { firstPlayerId: playerId, firstAmount: amt, firstColor: color },
        },
        events: [{ type: 'BID_PLACED', playerId, color }],
      };
    }

    const firstId = state.currentPlay.firstPlayerId;
    const firstAmt = state.currentPlay.firstAmount;
    const wins = { ...state.wins };
    let roundWinner = null;
    if (firstAmt > amt) {
      roundWinner = firstId;
      wins[firstId] += 1;
    } else if (amt > firstAmt) {
      roundWinner = playerId;
      wins[playerId] += 1;
    }

    const clinchTarget = state.tiebreak ? 2 : 5;
    const clinched = wins[firstId] >= clinchTarget || wins[playerId] >= clinchTarget;
    const endOfBlock = state.round >= state.totalRounds;
    const startTiebreak = !state.tiebreak && endOfBlock && wins[firstId] === wins[playerId];
    const finished = !startTiebreak && (clinched || endOfBlock);
    let gameWinner = null;
    if (finished) {
      if (wins[firstId] > wins[playerId]) gameWinner = firstId;
      else if (wins[playerId] > wins[firstId]) gameWinner = playerId;
    }

    const nextStarter = roundWinner || state.starterId;
    return {
      nextState: {
        ...state,
        points: startTiebreak ? Object.fromEntries(state.players.map((p) => [p.id, 33])) : nextPoints,
        wins: startTiebreak ? Object.fromEntries(state.players.map((p) => [p.id, 0])) : wins,
        totalRounds: startTiebreak ? state.totalRounds + 3 : state.totalRounds,
        tiebreak: state.tiebreak || startTiebreak,
        round: finished ? state.round : state.round + 1,
        starterId: nextStarter,
        turnPlayerId: finished ? null : nextStarter,
        currentPlay: null,
        phase: finished ? 'finished' : 'playing',
        winnerId: gameWinner,
        history: [
          ...state.history,
          {
            round: state.round,
            winnerId: roundWinner,
            plays: {
              [firstId]: { color: state.currentPlay.firstColor, amount: firstAmt },
              [playerId]: { color, amount: amt },
            },
          },
        ],
      },
      events: [
        { type: 'ROUND_RESOLVED', round: state.round, winnerId: roundWinner },
        ...(startTiebreak ? [{ type: 'TIEBREAK_STARTED', points: 33, rounds: 3 }] : []),
      ],
    };
  },

  getPlayerView(state, viewerId) {
    const lamps = {};
    const points = {};
    for (const p of state.players) {
      lamps[p.id] = computeLampStage(state.points[p.id]);
      points[p.id] = p.id === viewerId || state.phase === 'finished' ? state.points[p.id] : null;
    }
    const history = state.history.map((h) => ({
      round: h.round,
      winnerId: h.winnerId,
      plays: Object.fromEntries(
        Object.entries(h.plays).map(([pid, info]) => [
          pid,
          { color: info.color, amount: pid === viewerId || state.phase === 'finished' ? info.amount : null },
        ])
      ),
    }));
    return {
      gameId: state.gameId,
      viewerId,
      players: state.players,
      round: state.round,
      totalRounds: state.totalRounds,
      tiebreak: state.tiebreak,
      points,
      lamps,
      wins: { ...state.wins },
      scores: { ...state.wins },
      starterId: state.starterId,
      turnPlayerId: state.turnPlayerId,
      currentPlay: state.currentPlay
        ? {
            firstPlayerId: state.currentPlay.firstPlayerId,
            firstColor: state.currentPlay.firstColor,
            firstAmount: state.currentPlay.firstPlayerId === viewerId ? state.currentPlay.firstAmount : null,
          }
        : null,
      history,
      phase: state.phase,
      winnerId: state.winnerId,
    };
  },

  isTerminal(state) { return state.phase === 'finished'; },

  getResults(state) {
    if (state.phase !== 'finished') return null;
    const [p0, p1] = state.players;
    const best = Math.max(state.wins[p0.id], state.wins[p1.id]);
    const winners = state.players.filter((p) => state.wins[p.id] === best).map((p) => p.id);
    return { winners, scores: { ...state.wins }, isDraw: winners.length > 1 };
  },
};
