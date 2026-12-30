import assert from 'node:assert/strict';
import { test } from 'node:test';
import { MatchAdvantages } from '../app/src/core/matchAdvantages.js';
import { MatchRunner } from '../app/src/core/runner.js';
import { makePlayerMeta } from '../app/src/core/types.js';
import { PLAYABLE_GAMES } from '../app/src/core/registry.js';

const roster = (count) => Array.from({ length: count }, (_, index) => makePlayerMeta(index, `Seat ${index + 1}`, index > 0, 'easy'));

test('solo purchases stack, apply before the player moves, and expire with the match', () => {
  const settings = { gameId: 'minus_auction', seed: 23, players: roster(4), soloAdvantageBuyer: 'p1' };
  const runner = new MatchRunner(settings);
  while (runner.state.turnPlayerId !== 'p1') runner.stepBotTurn();
  const old = runner.state;
  runner.buyAdvantage('p1', 'chip_reserve');
  runner.buyAdvantage('p1', 'chip_reserve');
  assert.equal(runner.state.chips.p1, old.chips.p1 + 6);
  assert.equal(runner.state.turnPlayerId, 'p1');
  assert.equal(runner.getAdvantageShop('p1').balance, 10);
  runner.buyAdvantage('p1', 'scout');
  runner.buyAdvantage('p1', 'scout');
  const clues = runner.getAdvantageShop('p1').receipts.filter(({ clue }) => clue);
  assert.equal(new Set(clues.map(({ key }) => key)).size, 2);
  assert.equal(runner.getAdvantageShop('p2'), null);
  assert.ok(!JSON.stringify(runner.getViewFor('p2')).includes(clues[0].clue));
  assert.throws(() => runner.buyAdvantage('p2', 'chip_reserve'), /unavailable/);
  for (let n = 0; n < 6; n++) runner.buyAdvantage('p1', 'chip_reserve');
  assert.throws(() => runner.buyAdvantage('p1', 'chip_reserve'), /unavailable/);
  assert.equal(runner.getAdvantageShop('p1').balance, 0);
  assert.equal(new MatchRunner(settings).getAdvantageShop('p1').balance, 12);
  assert.equal(new MatchRunner({ ...settings, soloAdvantageBuyer: null }).getAdvantageShop('p1'), null);
});

test('finish boosts can stack past the lead, and last-place insurance is conditional', () => {
  const shop = new MatchAdvantages();
  const state = { gameId: 'distribution_game' };
  shop.purchase(state, 'p1', 'finish_insurance', 1);
  shop.purchase(state, 'p2', 'finish_boost', 2);
  shop.purchase(state, 'p3', 'finish_boost', 2);
  shop.purchase(state, 'p3', 'finish_boost', 2);
  shop.purchase(state, 'p3', 'finish_insurance', 1);
  const base = { winners: ['p1'], scores: { p1: 100, p2: 15, p3: -3 }, isDraw: false };
  assert.deepEqual(shop.resolve(base), { winners: ['p3'], scores: { p1: 2, p2: 2, p3: 3 }, isDraw: false,
    baseScores: base.scores, advantagePoints: { p1: 0, p2: 1, p3: 3 }, reason: 'Finish advantages applied to the table scores.' });
  assert.equal(new MatchAdvantages().resolve(base), base);
  const teamMatch = new MatchAdvantages();
  teamMatch.purchase(state, 'p4', 'finish_insurance', 1);
  const teamResult = teamMatch.resolve({ winners: ['p1', 'p2'], scores: { p1: 3, p2: 3, p3: 2, p4: 0 }, isDraw: false });
  assert.deepEqual(teamResult.winners, ['p1', 'p2']);
  assert.equal(teamResult.isDraw, false);
});

test('each multiplayer browser game exposes an affordable offer and settles a purchased finish correctly', () => {
  for (const [gameId, { module: game }] of Object.entries(PLAYABLE_GAMES)) {
    if (game.minPlayers < 3) continue;
    const runner = new MatchRunner({ gameId, seed: 42, players: roster(game.minPlayers), soloAdvantageBuyer: 'p1' });
    let turns = 0;
    while (runner.state.turnPlayerId !== 'p1' && !runner.isTerminal() && turns++ < 20) runner.stepBotTurn();
    const buyer = runner.getAdvantageShop('p1');
    assert.ok(buyer?.offers.length >= 2, gameId);
    runner.buyAdvantage('p1', 'finish_boost');
    while (!runner.isTerminal() && turns++ < 480) {
      if (runner.state.turnPlayerId === 'p1') runner.submitHumanAction('p1', runner.getLegalActionsFor('p1')[0]);
      else runner.stepBotTurn();
    }
    assert.ok(runner.isTerminal(), gameId);
    assert.equal(runner.getResults().advantagePoints.p1, 1, gameId);
    assert.equal(runner.getAdvantageShop('p1'), null, gameId);
  }
});
