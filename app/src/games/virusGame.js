import { createRng, shuffleWithRng } from '../core/rng.js';

export const virusGame = {
  id: 'virus_game',
  name: 'Virus Game',
  minPlayers: 7,
  maxPlayers: 16,
  defaultConfig: { rounds: 4 },

  createInitialState(players, seed, config = {}) {
    const rng = createRng(seed);
    const ids = shuffleWithRng(players.map((p) => p.id), rng);
    const roles = {};
    const alive = {};
    const infected = {};
    ids.forEach((id, i) => {
      alive[id] = true;
      infected[id] = false;
      if (i < 2) roles[id] = 'terrorist';
      else if (i < 4) roles[id] = 'researcher';
      else if (i === 4) roles[id] = 'antibody';
      else if (i === 5) roles[id] = 'officer';
      else roles[id] = 'citizen';
    });

    return {
      gameId: this.id,
      players: players.map((p) => ({ ...p })),
      roles, // SECRET!
      alive,
      infected,
      researchHits: {}, // { [researcherId]: [antibodyTargetId, ...] } — private to researcher team!
      cureProgress: 0,
      round: 1,
      totalRounds: config.rounds ?? 4,
      turnIdx: 0,
      turnPlayerId: players[0].id,
      winnerTeam: null,
      phase: 'playing',
      history: [],
    };
  },

  getLegalActions(state, playerId) {
    if (state.phase !== 'playing' || state.turnPlayerId !== playerId) return [];
    const role = state.roles[playerId];
    const others = state.players.filter((p) => p.id !== playerId && state.alive[p.id]);
    const acts = [{ type: 'PASS' }];
    if (role === 'terrorist') {
      for (const o of others) acts.push({ type: 'INFECT', targetId: o.id });
    } else if (role === 'researcher') {
      for (const o of others) acts.push({ type: 'RESEARCH', targetId: o.id });
    } else if (role === 'officer') {
      for (const o of others) acts.push({ type: 'SHOOT', targetId: o.id });
    }
    return acts;
  },

  applyAction(state, playerId, action) {
    if (state.phase !== 'playing' || state.turnPlayerId !== playerId) throw new Error('Not your turn');
    const alive = { ...state.alive };
    const infected = { ...state.infected };
    const researchHits = { ...state.researchHits };
    let cureProgress = state.cureProgress;
    let publicLog = `${playerId}: completed covert turn`;

    if (action.type === 'INFECT') {
      if (state.roles[action.targetId] !== 'antibody') {
        infected[action.targetId] = true;
      }
      publicLog = `Bio-scanner alert: ${infected[action.targetId] ? action.targetId + ' tested INFECTED' : 'an exposure attempt failed (immune target)'}`;
    } else if (action.type === 'RESEARCH') {
      if (state.roles[action.targetId] === 'antibody') {
        cureProgress += 1;
        researchHits[playerId] = [...(researchHits[playerId] || []), action.targetId];
        publicLog = `Lab breakthrough! Cure synthesis advanced to ${cureProgress}/2.`;
      }
    } else if (action.type === 'SHOOT') {
      alive[action.targetId] = false;
      publicLog = `Officer ${playerId} eliminated ${action.targetId} (Role revealed: ${state.roles[action.targetId].toUpperCase()})!`;
    }

    let nextIdx = (state.turnIdx + 1) % state.players.length;
    let wrapped = nextIdx <= state.turnIdx;
    let guard = 0;
    while (!alive[state.players[nextIdx].id] && guard++ < state.players.length) {
      const prev = nextIdx;
      nextIdx = (nextIdx + 1) % state.players.length;
      if (nextIdx <= prev) wrapped = true;
    }

    const round = wrapped ? state.round + 1 : state.round;
    const terroristsAlive = state.players.some((p) => alive[p.id] && state.roles[p.id] === 'terrorist');
    const infectableCitizens = state.players.filter((p) => alive[p.id] && state.roles[p.id] !== 'terrorist' && state.roles[p.id] !== 'antibody');
    const allCitizensInfected = infectableCitizens.length === 0 || infectableCitizens.every((p) => infected[p.id]);

    let winnerTeam = null;
    if (!terroristsAlive || cureProgress >= 2) winnerTeam = 'citizens';
    else if (allCitizensInfected || round > state.totalRounds) winnerTeam = 'terrorists';

    const finished = Boolean(winnerTeam);
    return {
      nextState: {
        ...state,
        alive,
        infected,
        researchHits,
        cureProgress,
        round: finished ? state.round : round,
        turnIdx: nextIdx,
        turnPlayerId: finished ? null : state.players[nextIdx].id,
        winnerTeam,
        phase: finished ? 'finished' : 'playing',
        history: [...state.history, publicLog],
      },
      events: [{ type: action.type, playerId }],
    };
  },

  getPlayerView(state, viewerId) {
    const myRole = viewerId ? state.roles[viewerId] : null;
    const knownRoles = {};
    for (const p of state.players) {
      if (
        state.phase === 'finished' ||
        !state.alive[p.id] ||
        p.id === viewerId ||
        (myRole && state.roles[p.id] === myRole && (myRole === 'terrorist' || myRole === 'researcher'))
      ) {
        knownRoles[p.id] = state.roles[p.id];
      } else {
        knownRoles[p.id] = '?';
      }
    }
    // Researchers share lab notes on confirmed Antibody hits
    let confirmedAntibodyId = null;
    if (myRole === 'researcher' || state.phase === 'finished') {
      for (const list of Object.values(state.researchHits || {})) {
        if (list && list.length > 0) confirmedAntibodyId = list[0];
      }
    }
    return {
      gameId: state.gameId,
      viewerId,
      players: state.players,
      round: state.round,
      totalRounds: state.totalRounds,
      alive: state.alive,
      infected: state.infected,
      cureProgress: state.cureProgress,
      knownRoles,
      confirmedAntibodyId,
      scores: Object.fromEntries(state.players.map((p) => [p.id, state.alive[p.id] ? 1 : 0])),
      turnPlayerId: state.turnPlayerId,
      phase: state.phase,
      winnerTeam: state.winnerTeam,
      history: state.history.slice(-8),
    };
  },

  isTerminal(state) { return state.phase === 'finished'; },

  getResults(state) {
    if (state.phase !== 'finished') return null;
    const winners = state.players.filter((p) => {
      const isTer = state.roles[p.id] === 'terrorist';
      return state.winnerTeam === 'terrorists' ? isTer : !isTer;
    }).map((p) => p.id);
    const scores = Object.fromEntries(state.players.map((p) => [p.id, winners.includes(p.id) ? 1 : 0]));
    return { winners, scores, isDraw: winners.length > 1, reason: `${state.winnerTeam?.toUpperCase()} victory` };
  },
};
