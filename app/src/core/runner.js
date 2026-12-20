import { createRng } from './rng.js';
import { getGameEntry, chooseBotDecision } from './registry.js';

export class MatchRunner {
  constructor({ gameId, players, seed, config = {}, broadcastPreset = null }) {
    const entry = getGameEntry(gameId);
    if (!entry) throw new Error(`Game ${gameId} is not implemented`);
    this.entry = entry;
    this.module = entry.module;
    this.seed = seed;
    this.botRng = createRng(seed ^ 0x9E3779B9);
    this.state = this.module.createInitialState(players, seed, config);
    this.broadcastPreset = broadcastPreset;
    this.aiTraces = [];
    this.listeners = new Set();
  }

  subscribe(fn) {
    this.listeners.add(fn);
    return () => this.listeners.delete(fn);
  }

  _notify(events = []) {
    for (const fn of this.listeners) fn(this, events);
  }

  getViewFor(viewerId) {
    return this.module.getPlayerView(this.state, viewerId);
  }

  getLegalActionsFor(playerId) {
    return this.module.getLegalActions(this.state, playerId);
  }

  isTerminal() {
    return this.module.isTerminal(this.state);
  }

  getResults() {
    return this.module.getResults(this.state);
  }

  submitHumanAction(playerId, action) {
    if (this.isTerminal()) return;
    const { nextState, events } = this.module.applyAction(this.state, playerId, action);
    this.state = nextState;
    this._notify(events);
  }

  stepBotTurn() {
    if (this.isTerminal()) return null;
    const pid = this.state.turnPlayerId;
    if (!pid) return null;
    const player = this.state.players.find((p) => p.id === pid);
    if (!player || !player.isBot) return null;

    // Bots ONLY receive getPlayerView (never raw state)
    const view = this.module.getPlayerView(this.state, pid);
    const legal = this.module.getLegalActions(this.state, pid);
    if (legal.length === 0) return null;

    const decision = chooseBotDecision(this.module.id, view, legal, this.botRng, player.difficulty || 'medium');
    const { nextState, events } = this.module.applyAction(this.state, pid, decision.action);
    this.state = nextState;

    const traceEntry = {
      playerId: pid,
      playerName: player.displayName,
      difficulty: player.difficulty,
      ...decision.trace,
    };
    this.aiTraces.push(traceEntry);
    if (this.aiTraces.length > 30) this.aiTraces.shift();

    this._notify(events);
    return traceEntry;
  }
}
