import assert from 'node:assert/strict';
import { test } from 'node:test';
import { PLAYABLE_GAMES } from '../app/src/core/registry.js';
import { buildTutorial } from '../app/src/ui/tutorial.js';
import { TUTORIAL_CONTENT } from '../app/src/ui/tutorialContent.js';

const cases = Object.keys(PLAYABLE_GAMES);
const byLabel = (facts, label) => facts.find((fact) => fact.label === label)?.value;

test('every game has rules, a concrete opening, and a resolved example', () => {
  assert.deepEqual(Object.keys(TUTORIAL_CONTENT).sort(), cases.slice().sort());
  for (const id of cases) {
    const rules = TUTORIAL_CONTENT[id];
    for (const field of ['goal', 'setup', 'turns', 'scoring']) assert.ok(rules[field]?.length > 15, `${id} ${field}`);
    const tutorial = buildTutorial(id);
    assert.equal(tutorial.index, -1, id);
    assert.equal(tutorial.frames[0].view.turnPlayerId, 'p1', id);
    assert.ok(tutorial.frames.length >= 2 && tutorial.frames.length <= 8, id);
    assert.equal(tutorial.frames.at(-1).resolved, true, id);
    assert.deepEqual(tutorial, buildTutorial(id), id);
    for (const stage of [tutorial.opening, tutorial.result]) {
      assert.ok(stage.text && stage.title, id);
      assert.ok(stage.facts.length >= 2, id);
      for (const { label, value } of stage.facts) {
        assert.ok(label && value != null && !/NaN|undefined/.test(String(value)), `${id}: ${label}`);
      }
    }
  }
});

test('hidden information stays hidden on the example board', () => {
  const tiles = buildTutorial('black_and_white');
  assert.equal(tiles.frames.at(-1).view.history[0].plays.p2.tile, null);
  assert.equal(tiles.frames.at(-1).view.scores.p2, 1);
  assert.match(tiles.result.text, /5 or 7/);

  const hex = buildTutorial('hexagon');
  assert.deepEqual(hex.frames[0].view.digits.slice(0, 3), [5, 3, 9]);
  assert.equal(hex.frames.at(-1).view.digits, null);
  assert.equal(hex.frames.at(-1).view.scores.p1, 1);
  assert.equal(byLabel(hex.result.facts, 'Your points'), '+1');
});

test('the poker comparison reports the resolved hand and pot, apart from the next deal', () => {
  const poker = buildTutorial('indian_poker');
  const final = poker.frames.at(-1).view;
  assert.equal(final.round, 2);
  assert.equal(final.lastResolution.cards.p2, 3);
  assert.equal(final.visibleCards.p2, 5);
  assert.equal(byLabel(poker.result.facts, 'Opponent’s revealed card'), 3);
  assert.equal(byLabel(poker.result.facts, 'Chips won'), 2);
});

test('examples reach the relevant payoff, including both sides of a tradeoff', () => {
  const farm = buildTutorial('abundance_and_famine');
  const final = farm.frames.at(-1).view;
  assert.deepEqual(final.history.at(-1), { round: 1, breadCount: 3, riceCount: 4 });
  assert.equal(final.scores.p1, 2);
  assert.equal(final.scores.p2, 0);
  assert.equal(byLabel(farm.result.facts, 'Rice payout each'), 2);
  assert.equal(byLabel(farm.result.facts, 'Bread payout each'), 0);

  const track = buildTutorial('monorail');
  assert.equal(track.frames.at(-1).view.winnerId, 'p1');
  assert.match(track.frames.at(-1).view.winReason, /closed loop/);

  const mill = buildTutorial('nine_mens_morris');
  assert.equal(mill.transcript.at(-1).action.type, 'REMOVE');
  assert.equal(mill.frames.at(-1).view.scores.p2, 8);

  const maze = buildTutorial('memory_maze');
  assert.ok(maze.frames.at(-1).view.history.at(-1).hitWallEdge);
  assert.deepEqual(maze.frames.at(-1).view.positions.p1, maze.frames[0].view.positions.p1);

  const zombie = buildTutorial('zombie_game');
  assert.equal(zombie.frames[0].view.myInfected, false);
  assert.equal(zombie.frames.at(-1).view.myInfected, true);

  const stocks = buildTutorial('stormy_stock_market');
  assert.equal(stocks.frames[0].view.scores.p1, 10);
  assert.equal(stocks.frames.at(-1).view.scores.p1, 11);

  const cure = buildTutorial('virus_game');
  assert.equal(cure.frames[0].view.cureProgress, 0);
  assert.equal(cure.frames.at(-1).view.cureProgress, 1);
});
