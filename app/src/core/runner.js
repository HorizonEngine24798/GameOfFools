import { createRng } from './rng.js';
import { getGameEntry, chooseBotDecision } from './registry.js';
import { MatchAdvantages, SOLO_ADVANTAGE_PIECES } from './matchAdvantages.js';

export class MatchRunner {
  constructor({ gameId, players, seed, config = {}, soloAdvantageBuyer = null }) {
    const entry = getGameEntry(gameId);
    if (!entry) throw new Error(`Game ${gameId} is not implemented`);
    this.entry = entry;
    this.module = entry.module;
    this.seed = seed;
    this.botRng = createRng(seed ^ 0x9E3779B9);
    this.state = this.module.createInitialState(players, seed, config);
    this.soloAdvantageBuyer = soloAdvantageBuyer;
    this.advantageShop = soloAdvantageBuyer ? new MatchAdvantages() : null;
    this.advantageBalance = SOLO_ADVANTAGE_PIECES;
    this.aiTraces = [];
    this.listeners = new Set();
  }

  subscribe(fn) {
    this.listeners.add(fn);
    return () => this.listeners.delete(fn);
  }

  _notify(events = [], action, actor) {
    for (const fn of this.listeners) fn(this, events, action, actor);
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
    const results = this.module.getResults(this.state);
    return this.advantageShop ? this.advantageShop.resolve(results) : results;
  }

  getAdvantageShop(playerId) {
    if (!this.advantageShop || this.soloAdvantageBuyer !== playerId || this.isTerminal()) return null;
    const canBuy = this.getLegalActionsFor(playerId).length > 0;
    return {
      balance: this.advantageBalance,
      offers: canBuy ? this.advantageShop.offers(this.state, playerId) : [],
      receipts: this.advantageShop.receiptsFor(playerId),
    };
  }

  buyAdvantage(playerId, id) {
    const shop = this.getAdvantageShop(playerId);
    if (!shop?.offers.some((offer) => offer.id === id)) throw new Error('This advantage is unavailable.');
    const { nextState, receipt, balance } = this.advantageShop.purchase(this.state, playerId, id, shop.balance);
    this.state = nextState;
    this.advantageBalance = balance;
    this._notify([{ type: 'ADVANTAGE_PURCHASED', playerId, id, cost: receipt.cost }], null, playerId);
  }

  submitHumanAction(playerId, action) {
    if (this.isTerminal()) return;
    const { nextState, events } = this.module.applyAction(this.state, playerId, action);
    this.state = nextState;
    this._notify(events, action, playerId);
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

    this._notify(events, decision.action, pid);
    return traceEntry;
  }
}
