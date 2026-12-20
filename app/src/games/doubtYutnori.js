import { createRng } from '../core/rng.js';

// Exact 10-sided die faces from RULES_MASTER.md: Do:2, Gae:2, Geol:2, Yut:1, Mo:1, Bust:2
const DIE_FACES = [1, 1, 2, 2, 3, 3, 4, 5, 'bust', 'bust'];

export const doubtYutnoriGame = {
  id: 'doubt_yutnori',
  name: 'Doubt Yutnori',
  minPlayers: 3,
  maxPlayers: 6,
  defaultConfig: { trackLen: 20, startingChips: 10 },

  createInitialState(players, seed, config = {}) {
    const rng = createRng(seed);
    const chips = {};
    const pos = {};
    for (const p of players) {
      chips[p.id] = config.startingChips ?? 10;
      pos[p.id] = 0;
    }
    return {
      gameId: this.id,
      seed,
      rngStep: 0,
      players: players.map((p) => ({ ...p })),
      trackLen: config.trackLen ?? 20,
      chips,
      pos,
      pot: 2,
      turnIdx: 0,
      turnPlayerId: players[0].id,
      subPhase: 'roll', // 'roll' | 'declare' | 'doubt_check'
      secretRoll: null,
      declaredVal: null,
      doubterIdx: 1,
      winnerId: null,
      phase: 'playing',
      history: [],
    };
  },

  getLegalActions(state, playerId) {
    if (state.phase !== 'playing' || state.turnPlayerId !== playerId) return [];
    if (state.subPhase === 'roll') return [{ type: 'ROLL_DIE' }];
    if (state.subPhase === 'declare') return [1, 2, 3, 4, 5].map((val) => ({ type: 'DECLARE', val }));
    if (state.subPhase === 'doubt_check') return [{ type: 'PASS_DOUBT' }, { type: 'CALL_DOUBT' }];
    return [];
  },

  applyAction(state, playerId, action) {
    if (state.phase !== 'playing' || state.turnPlayerId !== playerId) throw new Error('Not your turn');
    const rng = createRng(state.seed + (state.rngStep + 1) * 5381);

    if (state.subPhase === 'roll' && action.type === 'ROLL_DIE') {
      const secretRoll = DIE_FACES[Math.floor(rng() * DIE_FACES.length)];
      return {
        nextState: { ...state, secretRoll, subPhase: 'declare', rngStep: state.rngStep + 1 },
        events: [{ type: 'ROLLED', playerId }],
      };
    }

    if (state.subPhase === 'declare' && action.type === 'DECLARE') {
      const nextDoubter = (state.turnIdx + 1) % state.players.length;
      return {
        nextState: {
          ...state,
          declaredVal: action.val,
          subPhase: 'doubt_check',
          doubterIdx: nextDoubter,
          turnPlayerId: state.players[nextDoubter].id,
        },
        events: [{ type: 'DECLARED', playerId, val: action.val }],
      };
    }

    if (state.subPhase === 'doubt_check') {
      const runner = state.players[state.turnIdx];
      const chips = { ...state.chips };
      const pos = { ...state.pos };
      let pot = state.pot;
      let busted = false;

      if (action.type === 'CALL_DOUBT') {
        if (state.secretRoll !== state.declaredVal) {
          // Caught lying! Runner busted back to 0, doubter takes 1 from pot
          busted = true;
          pos[runner.id] = 0;
          if (pot > 0) { pot--; chips[playerId]++; }
        } else {
          // Truthful! Doubter pays 1 chip to pot, runner moves
          if (chips[playerId] > 0) { chips[playerId]--; pot = Math.min(10, pot + 1); }
          pos[runner.id] = Math.min(state.trackLen, pos[runner.id] + state.declaredVal);
        }
      } else {
        // No doubt -> runner moves declared steps
        pos[runner.id] = Math.min(state.trackLen, pos[runner.id] + state.declaredVal);
      }

      const won = pos[runner.id] >= state.trackLen;
      if (won) chips[runner.id] += pot;
      const nextRunnerIdx = (state.turnIdx + 1) % state.players.length;
      const finished = won || state.history.length >= 60;

      return {
        nextState: {
          ...state,
          chips,
          pos,
          pot: won ? 0 : pot,
          turnIdx: nextRunnerIdx,
          turnPlayerId: finished ? null : state.players[nextRunnerIdx].id,
          subPhase: 'roll',
          secretRoll: null,
          declaredVal: null,
          winnerId: won ? runner.id : null,
          phase: finished ? 'finished' : 'playing',
          history: [...state.history, { runnerId: runner.id, declared: state.declaredVal, doubtedBy: action.type === 'CALL_DOUBT' ? playerId : null, busted }],
        },
        events: [{ type: 'TURN_END', busted }],
      };
    }
    throw new Error('Unknown action');
  },

  getPlayerView(state, viewerId) {
    const runnerId = state.players[state.turnIdx]?.id;
    return {
      gameId: state.gameId,
      viewerId,
      players: state.players,
      trackLen: state.trackLen,
      pos: { ...state.pos },
      chips: { ...state.chips },
      scores: { ...state.pos },
      pot: state.pot,
      subPhase: state.subPhase,
      runnerId,
      secretRoll: viewerId === runnerId || state.phase === 'finished' ? state.secretRoll : null,
      declaredVal: state.declaredVal,
      turnPlayerId: state.turnPlayerId,
      phase: state.phase,
      history: state.history.slice(-6),
    };
  },

  isTerminal(state) { return state.phase === 'finished'; },

  getResults(state) {
    if (state.phase !== 'finished') return null;
    if (state.winnerId) return { winners: [state.winnerId], scores: { ...state.pos }, isDraw: false };
    let best = -1;
    for (const p of state.players) if (state.pos[p.id] > best) best = state.pos[p.id];
    const winners = state.players.filter((p) => state.pos[p.id] === best).map((p) => p.id);
    return { winners, scores: { ...state.pos }, isDraw: winners.length > 1 };
  },
};
