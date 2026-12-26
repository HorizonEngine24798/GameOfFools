import { createRng, shuffleWithRng } from '../core/rng.js';

export const swordsAndShieldsGame = {
  id: 'swords_and_shields',
  name: 'Swords and Shields',
  minPlayers: 7,
  maxPlayers: 16,
  defaultConfig: {},

  createInitialState(players, seed) {
    const rng = createRng(seed);
    const teams = {};
    const leaders = { A: null, B: null };
    const alive = {};
    const hands = {};
    const teamA = [], teamB = [];

    players.forEach((p, i) => {
      const t = i % 2 === 0 ? 'A' : 'B';
      teams[p.id] = t;
      alive[p.id] = true;
      if (t === 'A') teamA.push(p.id);
      else teamB.push(p.id);
    });
    leaders.A = teamA[Math.floor(rng() * teamA.length)];
    leaders.B = teamB[Math.floor(rng() * teamB.length)];

    const equipTeam = (pids) => {
      const pool = shuffleWithRng(['sword', 'sword', 'sword', 'sword', 'dual_sword', 'shield', 'shield', 'shield', 'bare', 'bare', 'sword', 'shield'], rng);
      pids.forEach((id, idx) => {
        hands[id] = { left: pool[idx * 2] || 'bare', right: pool[idx * 2 + 1] || 'bare' };
      });
    };
    equipTeam(teamA);
    equipTeam(teamB);

    return {
      gameId: this.id,
      players: players.map((p) => ({ ...p })),
      teams,
      leaders,
      alive,
      hands, // SECRET!
      turnIdx: 0,
      turnPlayerId: players[0].id,
      winnerTeam: null,
      phase: 'playing',
      history: [],
    };
  },

  getLegalActions(state, playerId) {
    if (state.phase !== 'playing' || state.turnPlayerId !== playerId) return [];
    const myTeam = state.teams[playerId];
    const enemies = state.players.filter((p) => state.alive[p.id] && state.teams[p.id] !== myTeam);
    const acts = [];
    for (const e of enemies) {
      acts.push({ type: 'ATTACK', targetId: e.id, hand: 'left', claimWeapon: 'sword' });
      acts.push({ type: 'ATTACK', targetId: e.id, hand: 'right', claimWeapon: 'sword' });
    }
    return acts;
  },

  applyAction(state, playerId, action) {
    if (state.phase !== 'playing' || state.turnPlayerId !== playerId) throw new Error('Not your turn');
    const alive = { ...state.alive };
    const myHand = state.hands[playerId][action.hand];
    const targetHand = state.hands[action.targetId];
    const hasSword = myHand === 'sword' || myHand === 'dual_sword';
    const targetShielded = targetHand.left === 'shield' || targetHand.right === 'shield';

    let msg = '';
    if (!hasSword) {
      // Bluff caught! Attacker eliminated
      alive[playerId] = false;
      msg = `${playerId} bluffed Sword and was eliminated!`;
    } else if (!targetShielded) {
      alive[action.targetId] = false;
      msg = `${playerId} struck ${action.targetId} (unshielded)!`;
    } else {
      msg = `${action.targetId} blocked ${playerId}'s strike with Shield!`;
    }

    let winnerTeam = null;
    if (!alive[state.leaders.A]) winnerTeam = 'B';
    if (!alive[state.leaders.B]) winnerTeam = 'A';

    let nextIdx = (state.turnIdx + 1) % state.players.length;
    let guard = 0;
    while (!alive[state.players[nextIdx].id] && guard++ < state.players.length) {
      nextIdx = (nextIdx + 1) % state.players.length;
    }
    const finished = Boolean(winnerTeam) || state.history.length >= 40;

    return {
      nextState: {
        ...state,
        alive,
        turnIdx: nextIdx,
        turnPlayerId: finished ? null : state.players[nextIdx].id,
        winnerTeam,
        phase: finished ? 'finished' : 'playing',
        history: [...state.history, msg],
      },
      events: [{ type: 'COMBAT', msg }],
    };
  },

  getPlayerView(state, viewerId) {
    const myTeam = viewerId ? state.teams[viewerId] : null;
    const visibleHands = {};
    for (const p of state.players) {
      visibleHands[p.id] = state.phase === 'finished' || state.teams[p.id] === myTeam ? state.hands[p.id] : null;
    }
    return {
      gameId: state.gameId,
      viewerId,
      players: state.players,
      teams: state.teams,
      alive: state.alive,
      myLeader: myTeam ? state.leaders[myTeam] : null,
      visibleHands,
      scores: Object.fromEntries(state.players.map((p) => [p.id, state.alive[p.id] ? 1 : 0])),
      turnPlayerId: state.turnPlayerId,
      phase: state.phase,
      winnerTeam: state.winnerTeam,
      history: state.history.slice(-6),
    };
  },

  isTerminal(state) { return state.phase === 'finished'; },

  getResults(state) {
    if (state.phase !== 'finished') return null;
    const winners = state.players.filter((p) => state.teams[p.id] === state.winnerTeam).map((p) => p.id);
    const scores = Object.fromEntries(state.players.map((p) => [p.id, winners.includes(p.id) ? 1 : 0]));
    return { winners, scores, isDraw: winners.length > 1 };
  },
};
