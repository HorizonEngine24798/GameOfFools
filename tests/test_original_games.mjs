import assert from 'node:assert/strict';
import { test } from 'node:test';
import { makePlayerMeta } from '../app/src/core/types.js';
import { signalLedgerGame } from '../app/src/games/signalLedger.js';
import { relayGridGame } from '../app/src/games/relayGrid.js';
import { runSingleBotMatch } from '../app/src/tests/suite.js';

const roster = (count, difficulty = 'easy') => Array.from({ length: count }, (_, index) =>
  makePlayerMeta(index, `Seat ${index + 1}`, true, difficulty));

test('Signal Ledger debits the scan once, keeps the clue private, and records credit earnings', () => {
  const game = signalLedgerGame;
  const [sender, reader] = roster(2);
  const initial = game.createInitialState([sender, reader], 42, { starterId: sender.id });
  const actual = game.getPlayerView(initial, sender.id).myValue;
  const falseClaim = actual === 1 ? 2 : actual - 1;
  assert.equal(game.getPlayerView(initial, reader.id).myValue, null);
  assert.ok(!('values' in game.getPlayerView(initial, sender.id)));

  const signal = game.applyAction(initial, sender.id, { type: 'SIGNAL', claim: falseClaim }).nextState;
  assert.equal(game.getPlayerView(signal, reader.id).myClue, null);
  const scan = game.applyAction(signal, reader.id, { type: 'SCAN' });
  assert.equal(scan.nextState.credits[reader.id], 0);
  assert.equal(scan.nextState.turnPlayerId, reader.id);
  assert.equal(scan.events[0].amount, 2);
  assert.ok(!('clue' in scan.events[0]));
  assert.equal(game.getPlayerView(scan.nextState, reader.id).myClue, actual % 2 ? 'Odd' : 'Even');
  assert.equal(game.getPlayerView(scan.nextState, sender.id).myClue, null);
  assert.equal(game.getPlayerView(scan.nextState, null).myClue, null);
  assert.throws(() => game.applyAction(scan.nextState, reader.id, { type: 'SCAN' }), /Illegal/);

  const challenged = game.applyAction(scan.nextState, reader.id, { type: 'CHALLENGE' }).nextState;
  assert.equal(challenged.scores[reader.id], 3);
  assert.equal(challenged.credits[reader.id], 1);
  assert.equal(challenged.history[0].earned[reader.id], 1);
  assert.equal(challenged.history[0].value, actual);
  assert.equal(challenged.senderId, reader.id);
  assert.equal(game.getPlayerView(challenged, sender.id).myValue, null);
});

test('Relay Grid redacts opposing plans and settles route ties without spending a tile twice', () => {
  const game = relayGridGame;
  const players = roster(4);
  const initial = game.createInitialState(players, 42);
  const send = (state, route, power) => game.applyAction(state, state.turnPlayerId, { type: 'DISPATCH', route, power });
  const first = send(initial, 'North', 2);
  assert.deepEqual(Object.keys(game.getPlayerView(first.nextState, 'p3').plans), ['p1']);
  assert.deepEqual(game.getPlayerView(first.nextState, 'p2').plans, {});
  assert.deepEqual(game.getPlayerView(first.nextState, null).plans, {});
  assert.deepEqual(game.getPlayerView(first.nextState, 'p2').budgets.p1, initial.budgets.p1);
  assert.deepEqual(first.events, [{ type: 'DISPATCH_LOCKED', playerId: 'p1' }]);

  const second = send(first.nextState, 'North', 2).nextState;
  const third = send(second, 'Central', 1).nextState;
  const { nextState: resolved } = send(third, 'South', 3);
  assert.deepEqual(resolved.teamScores, initial.schedules[0].slice(1));
  assert.deepEqual(resolved.budgets.p1, [1, 1, 2, 3, 3]);
  assert.deepEqual(initial.budgets.p1, [1, 1, 2, 2, 3, 3]);
  assert.equal(resolved.turnPlayerId, 'p2');
  assert.deepEqual(resolved.plans, {});
  assert.deepEqual(resolved.history[0].routes.map(({ winner }) => winner), [null, 0, 1]);
});

test('all four AI levels terminate deterministically on both original games', () => {
  for (const game of [signalLedgerGame, relayGridGame]) {
    for (const tier of ['easy', 'medium', 'hard', 'impossible']) {
      const players = roster(game.minPlayers, tier);
      const first = runSingleBotMatch(game.id, players, 4242);
      assert.equal(first.terminal, true, `${game.name} ${tier}`);
      assert.deepEqual(first, runSingleBotMatch(game.id, players, 4242));
    }
  }
});
