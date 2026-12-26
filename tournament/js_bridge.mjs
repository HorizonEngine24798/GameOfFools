/**
 * Node.js JSON-RPC Stdio Bridge to all 45 ES2022 Game Modules (`app/src/games/*.js`).
 * Automatically spawned by `tournament/engine_adapter.py` whenever `node` is present on PATH.
 */

import readline from 'node:readline';
import { PLAYABLE_GAMES } from '../app/src/core/registry.js';
import { RULES_DOCS } from '../app/src/data/rulesDocs.js';

const sessions = new Map();
let nextSessionId = 1;

const rl = readline.createInterface({
  input: process.stdin,
  crlfDelay: Infinity,
});

function reply(id, result = null, error = null) {
  process.stdout.write(JSON.stringify({ id, result, error }) + '\n');
}

rl.on('line', (line) => {
  if (!line.trim()) return;
  let req;
  try {
    req = JSON.parse(line);
  } catch (err) {
    reply(null, null, 'Invalid JSON');
    return;
  }

  const { id, method, params = {} } = req;
  try {
    if (method === 'list_games') {
      const list = Object.entries(PLAYABLE_GAMES).map(([gid, entry]) => ({
        id: gid,
        name: entry.module.name,
        minPlayers: entry.module.minPlayers,
        maxPlayers: entry.module.maxPlayers,
        rules: RULES_DOCS[gid] || null,
      }));
      reply(id, list);
      return;
    }

    if (method === 'create_match') {
      const { gameId, players, seed, config = {} } = params;
      const entry = PLAYABLE_GAMES[gameId];
      if (!entry) throw new Error(`Unknown gameId: ${gameId}`);
      const sid = `m_${nextSessionId++}`;
      const state = entry.module.createInitialState(players, seed, config);
      sessions.set(sid, { gameId, module: entry.module, state });
      reply(id, {
        sessionId: sid,
        terminal: entry.module.isTerminal(state),
        turnPlayerId: state.turnPlayerId,
        round: state.round ?? 1,
      });
      return;
    }

    const sess = sessions.get(params.sessionId);
    if (!sess) throw new Error(`Unknown sessionId: ${params.sessionId}`);
    const { module: mod, state } = sess;

    if (method === 'get_turn_info') {
      reply(id, {
        terminal: mod.isTerminal(state),
        turnPlayerId: state.turnPlayerId,
        round: state.round ?? 1,
        totalRounds: state.totalRounds ?? state.rounds ?? null,
        results: mod.isTerminal(state) ? mod.getResults(state) : null,
      });
      return;
    }

    if (method === 'get_player_context') {
      const { playerId } = params;
      reply(id, {
        view: mod.getPlayerView(state, playerId),
        legalActions: mod.getLegalActions(state, playerId),
        terminal: mod.isTerminal(state),
        turnPlayerId: state.turnPlayerId,
      });
      return;
    }

    if (method === 'apply_action') {
      const { playerId, action } = params;
      const { nextState, events } = mod.applyAction(state, playerId, action);
      sess.state = nextState;
      reply(id, {
        events,
        terminal: mod.isTerminal(nextState),
        turnPlayerId: nextState.turnPlayerId,
        round: nextState.round ?? 1,
        results: mod.isTerminal(nextState) ? mod.getResults(nextState) : null,
      });
      return;
    }

    if (method === 'destroy_match') {
      sessions.delete(params.sessionId);
      reply(id, { ok: true });
      return;
    }

    throw new Error(`Unknown method: ${method}`);
  } catch (err) {
    reply(id, null, String(err?.message || err));
  }
});
