import { createRng, pickRandom } from '../core/rng.js';

export const blackAndWhiteGame = {
  id: 'black_and_white',
  name: 'Black and White',
  minPlayers: 2,
  maxPlayers: 2,
  defaultConfig: {
    tiles: [0, 1, 2, 3, 4, 5, 6, 7, 8],
  },

  createInitialState(players, seed, config = {}) {
    const rng = createRng(seed);
    const tiles = (config.tiles || this.defaultConfig.tiles).slice().sort((a, b) => a - b);
    const starterIndex = config.starterId && players.some((p) => p.id === config.starterId)
      ? players.findIndex((p) => p.id === config.starterId)
      : rng() < 0.5 ? 0 : 1;
    const hands = {};
    const scores = {};
    for (const p of players) {
      hands[p.id] = tiles.slice();
      scores[p.id] = 0;
    }

    return {
      gameId: this.id,
      players: players.map((p) => ({ ...p })),
      round: 1,
      totalRounds: tiles.length,
      starterId: players[starterIndex].id,
      turnPlayerId: players[starterIndex].id,
      hands,
      scores,
      currentPlay: null, // { firstPlayerId, firstTile, firstColor }
      history: [], // { round, starterId, winnerId, plays: { [pid]: { color, tile } } }
      phase: 'playing', // 'playing' | 'finished'
    };
  },

  getLegalActions(state, playerId) {
    if (state.phase !== 'playing' || state.turnPlayerId !== playerId) return [];
    return state.hands[playerId].map((tile) => ({ type: 'PLAY_TILE', tile }));
  },

  applyAction(state, playerId, action) {
    if (state.phase !== 'playing' || state.turnPlayerId !== playerId) {
      throw new Error('Not your turn');
    }
    if (!action || action.type !== 'PLAY_TILE') {
      throw new Error('Invalid action type');
    }
    const hand = state.hands[playerId];
    if (!hand.includes(action.tile)) {
      throw new Error(`Tile ${action.tile} not in hand`);
    }

    const tile = action.tile;
    const color = tile % 2 === 0 ? 'black' : 'white';
    const newHand = hand.filter((t) => t !== tile);
    const newHands = { ...state.hands, [playerId]: newHand };
    const events = [{ type: 'TILE_PLAYED', playerId, color, round: state.round }];

    const otherId = state.players.find((p) => p.id !== playerId).id;

    if (!state.currentPlay) {
      // First player of the round played
      return {
        nextState: {
          ...state,
          hands: newHands,
          turnPlayerId: otherId,
          currentPlay: {
            firstPlayerId: playerId,
            firstTile: tile,
            firstColor: color,
          },
        },
        events,
      };
    }

    // Second player played -> resolve round (numbers stay hidden!)
    const firstId = state.currentPlay.firstPlayerId;
    const firstTile = state.currentPlay.firstTile;
    const firstColor = state.currentPlay.firstColor;

    let winnerId = null;
    const newScores = { ...state.scores };
    if (firstTile > tile) {
      winnerId = firstId;
      newScores[firstId] += 1;
    } else if (tile > firstTile) {
      winnerId = playerId;
      newScores[playerId] += 1;
    }

    const nextStarterId = winnerId || state.starterId;
    const nextRound = state.round + 1;
    const finished = nextRound > state.totalRounds;

    events.push({
      type: 'ROUND_RESOLVED',
      round: state.round,
      winnerId,
      plays: {
        [firstId]: { color: firstColor },
        [playerId]: { color },
      },
    });

    if (finished) {
      events.push({ type: 'GAME_OVER', scores: newScores });
    }

    return {
      nextState: {
        ...state,
        hands: newHands,
        scores: newScores,
        round: finished ? state.totalRounds : nextRound,
        starterId: nextStarterId,
        turnPlayerId: finished ? null : nextStarterId,
        currentPlay: null,
        history: [
          ...state.history,
          {
            round: state.round,
            starterId: state.starterId,
            winnerId,
            plays: {
              [firstId]: { color: firstColor, tile: firstTile },
              [playerId]: { color, tile },
            },
          },
        ],
        phase: finished ? 'finished' : 'playing',
      },
      events,
    };
  },

  /**
   * Perspective-redacted view: NEVER leaks opponent's hand values or played tile numbers!
   */
  getPlayerView(state, viewerId) {
    const oppCounts = {};
    const myHand = viewerId && state.hands[viewerId] ? state.hands[viewerId].slice() : [];

    for (const p of state.players) {
      const h = state.hands[p.id];
      oppCounts[p.id] = {
        total: h.length,
        black: h.filter((t) => t % 2 === 0).length,
        white: h.filter((t) => t % 2 === 1).length,
      };
    }

    // Redact opponent tile numbers from history
    const redactedHistory = state.history.map((h) => {
      const plays = {};
      for (const [pid, info] of Object.entries(h.plays)) {
        plays[pid] = {
          color: info.color,
          tile: pid === viewerId || state.phase === 'finished' ? info.tile : null,
        };
      }
      return {
        round: h.round,
        starterId: h.starterId,
        winnerId: h.winnerId,
        plays,
      };
    });

    return {
      gameId: state.gameId,
      viewerId,
      players: state.players,
      round: state.round,
      totalRounds: state.totalRounds,
      starterId: state.starterId,
      turnPlayerId: state.turnPlayerId,
      phase: state.phase,
      scores: { ...state.scores },
      myHand,
      tileCounts: oppCounts,
      currentPlay: state.currentPlay
        ? {
            firstPlayerId: state.currentPlay.firstPlayerId,
            firstColor: state.currentPlay.firstColor,
            firstTile:
              state.currentPlay.firstPlayerId === viewerId ? state.currentPlay.firstTile : null,
          }
        : null,
      history: redactedHistory,
    };
  },

  isTerminal(state) {
    return state.phase === 'finished';
  },

  getResults(state) {
    if (state.phase !== 'finished') return null;
    const [p1, p2] = state.players;
    const s1 = state.scores[p1.id];
    const s2 = state.scores[p2.id];
    let winners = [];
    if (s1 > s2) winners = [p1.id];
    else if (s2 > s1) winners = [p2.id];
    else winners = [p1.id, p2.id]; // Tie
    return {
      winners,
      scores: { ...state.scores },
      isDraw: s1 === s2,
    };
  },
};
