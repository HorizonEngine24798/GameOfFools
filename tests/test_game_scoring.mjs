import assert from 'node:assert/strict';
import { PLAYABLE_GAMES } from '../app/src/core/registry.js';
import { makePlayerMeta } from '../app/src/core/types.js';
import { runSingleBotMatch } from '../app/src/tests/suite.js';
import { zombieGame } from '../app/src/games/zombieGame.js';
import { middleRaceGame } from '../app/src/games/middleRace.js';
import { distributionGame } from '../app/src/games/distributionGame.js';
import { blackAndWhite2Game } from '../app/src/games/blackAndWhite2.js';
import { blackAndWhiteGame } from '../app/src/games/blackAndWhite.js';
import { isQuattro } from '../app/src/games/quattro.js';
import { minusAuctionGame } from '../app/src/games/minusAuction.js';
import { laserChessGame } from '../app/src/games/laserChess.js';

const players = Array.from({ length: 8 }, (_, i) => makePlayerMeta(i, `P${i + 1}`, true, 'easy'));
const seven = players.slice(0, 7);
const auction = minusAuctionGame.createInitialState(seven, 42);
assert.equal(minusAuctionGame.maxPlayers, 7);
assert.equal(Object.keys(auction.chips).length, 7);
assert.ok(Object.values(auction.chips).every((chips) => chips === 9));
let passed = auction;
for (let i = 0; i < seven.length; i++) {
  passed = minusAuctionGame.applyAction(passed, passed.turnPlayerId, { type: 'PASS' }).nextState;
}
assert.equal(passed.turnPlayerId, auction.turnPlayerId);
assert.equal(passed.chipsOnCube, 7);
// Rotate the taker by passing eight times on each lot. This match takes
// longer than the referee's generic 260-turn allowance.
let longAuction = auction;
let auctionTurns = 0;
while (!minusAuctionGame.isTerminal(longAuction)) {
  const seat = longAuction.turnPlayerId;
  const actions = minusAuctionGame.getLegalActions(longAuction, seat);
  const pass = actions.find((action) => action.type === 'PASS');
  const selected = auctionTurns % 9 < 8 && pass ? pass : actions[0];
  longAuction = minusAuctionGame.applyAction(longAuction, seat, selected).nextState;
  assert.ok(++auctionTurns <= 2048);
}
assert.equal(auctionTurns, 288);
assert.equal(Object.values(longAuction.chips).reduce((total, chips) => total + chips, 0), 63);
const laser = laserChessGame.createInitialState(players.slice(0, 2), 42);
const laserAction = laserChessGame.getLegalActions(laser, laser.turnPlayerId)[0];
const laserNext = laserChessGame.applyAction(laser, laser.turnPlayerId, laserAction).nextState;
assert.equal(laserNext.lastBeams.length, 1);
assert.equal(laserNext.lastBeams[0].owner, laser.turnPlayerId);
assert.equal(isQuattro([{color:'red',num:1},{color:'blue',num:1},{color:'green',num:2},{color:'yellow',num:3}]), false);
assert.equal(isQuattro([{color:'red',num:1},{color:'blue',num:2},{color:'green',num:3},{color:'yellow',num:4}]), true);
const forcedLead = blackAndWhiteGame.createInitialState(players.slice(0, 2), 777, { starterId: players[1].id });
assert.equal(forcedLead.turnPlayerId, players[1].id);
const zombie = zombieGame.createInitialState(players, 777);
assert.equal(zombie.totalRounds, 3);
assert.equal(zombie.initialZombies.length, 2);
const infected = zombie.initialZombies[0];
const human = players.find((p) => !zombie.infected[p.id]).id;
const hit = zombieGame.applyAction({ ...zombie, turnPlayerId: infected }, infected, { type: 'TOUCH', targetId: human }).nextState;
assert.equal(hit.infected[human], true);
assert.equal(hit.points[infected], 0, 'infecting someone must not earn a point');
const cure = zombieGame.applyAction({ ...zombie, turnPlayerId: infected }, infected, { type: 'USE_CURE' }).nextState;
assert.equal(cure.infected[infected], true, 'an initial zombie cannot cure itself');
const finished = { ...zombie, phase: 'finished', points: Object.fromEntries(players.map((p, i) => [p.id, i])) };
const zResult = zombieGame.getResults(finished);
for (const id of zombie.initialZombies) assert.equal(zResult.scores[id], 0);
assert.ok(zResult.winners.every((id) => !zombie.infected[id]));
const allInfected = { ...finished, infected: Object.fromEntries(players.map((p) => [p.id, true])) };
assert.deepEqual(new Set(zombieGame.getResults(allInfected).winners), new Set(zombie.initialZombies));

const mid = middleRaceGame.createInitialState(players, 2);
mid.phase = 'finished';
players.forEach((p, i) => { mid.pos[p.id] = i; });
const mResult = middleRaceGame.getResults(mid);
assert.equal(mResult.winners[0], players[4].id);
assert.equal(mResult.scores[players[4].id], 0);
assert.ok(mResult.scores[players[7].id] < 0);

const dist = distributionGame.createInitialState(players, 4);
dist.phase = 'finished';
dist.winners = [players[0].id, players[1].id];
dist.shares[players[0].id] = 0;
dist.shares[players[1].id] = 1;
dist.shares[players[2].id] = 100;
const dResult = distributionGame.getResults(dist);
assert.deepEqual(new Set(dResult.winners), new Set(dist.winners));
assert.equal(dResult.scores[players[0].id], 1);
assert.equal(dResult.scores[players[2].id], 0);
assert.equal(dResult.shares[players[2].id], 100);

let bw = blackAndWhite2Game.createInitialState(players.slice(0, 2), 123);
for (let i = 0; i < 18; i++) {
  bw = blackAndWhite2Game.applyAction(bw, bw.turnPlayerId, { type: 'BID_POINTS', amount: 0 }).nextState;
}
assert.equal(bw.tiebreak, true);
assert.equal(bw.round, 10);
assert.equal(bw.totalRounds, 12);
assert.deepEqual(Object.values(bw.points), [33, 33]);
assert.deepEqual(Object.values(bw.wins), [0, 0]);
const tiebreakWinner = bw.turnPlayerId;
for (let i = 0; i < 2; i++) {
  bw = blackAndWhite2Game.applyAction(bw, tiebreakWinner, { type: 'BID_POINTS', amount: 1 }).nextState;
  bw = blackAndWhite2Game.applyAction(bw, bw.turnPlayerId, { type: 'BID_POINTS', amount: 0 }).nextState;
}
assert.equal(bw.phase, 'finished');
assert.deepEqual(blackAndWhite2Game.getResults(bw).winners, [tiebreakWinner]);

let checked = 0;
for (const [id, entry] of Object.entries(PLAYABLE_GAMES)) {
  for (const seed of [101, 202, 303]) {
    const roster = Array.from({ length: Math.max(2, entry.module.minPlayers) }, (_, i) => makePlayerMeta(i, `P${i + 1}`, true, 'easy'));
    const game = runSingleBotMatch(id, roster, seed);
    assert.ok(game.terminal && game.results, `${id} did not finish for seed ${seed}`);
    const { scores, winners } = game.results;
    for (const p of roster) assert.ok(Number.isFinite(scores[p.id]), `${id} missing numeric score for ${p.id}`);
    assert.ok(winners.length, `${id} has no winner`);
    const high = Math.max(...roster.map((p) => scores[p.id]));
    for (const winner of winners) assert.equal(scores[winner], high, `${id}: winner ${winner} is not top scoring`);
    checked++;
  }
}
console.log(`Checked result scores and winners in ${checked} matches across ${Object.keys(PLAYABLE_GAMES).length} games.`);
