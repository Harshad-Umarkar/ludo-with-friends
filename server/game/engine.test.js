import test from 'node:test';
import assert from 'node:assert/strict';
import { HOME_COLORS, QUICK_MESSAGES, START } from '../config/board.js';
import { legalTokens, move, newGame, resolveNoMove, roll } from './engine.js';

const players = [
  { id: 'a', nickname: 'Ari', color: 'red' },
  { id: 'b', nickname: 'Bea', color: 'blue' },
];
const randomFor = (value) => () => (value - 1) / 6;

test('a roll without a six waits for the result window, then passes the turn', () => {
  const game = newGame(players);
  const result = roll(game, players, randomFor(3));
  assert.equal(result.dice, 3);
  assert.deepEqual(result.legal, []);
  assert.equal(game.turn, 0);
  assert.equal(game.dice, 3);
  assert.throws(() => move(game, players, 0), /cannot move/);
  assert.equal(resolveNoMove(game, players, 0, 3), true);
  assert.equal(game.turn, 1);
  assert.equal(game.dice, null);
  assert.equal(resolveNoMove(game, players, 0, 3), false);
});

test('a six with no available token preserves the turn and unlocks another roll after resolution', () => {
  const game = newGame(players);
  game.tokens.red = [56, 57, 57, 57];
  const result = roll(game, players, randomFor(6));
  assert.deepEqual(result.legal, []);
  assert.equal(game.turn, 0);
  assert.equal(game.dice, 6);
  assert.equal(resolveNoMove(game, players, 0, 6), true);
  assert.equal(game.turn, 0);
  assert.equal(game.dice, null);
});

test('a six can bring a token out and grants another roll', () => {
  const game = newGame(players);
  roll(game, players, randomFor(6));
  move(game, players, 1);
  assert.equal(game.tokens.red[1], 0);
  assert.equal(game.turn, 0);
  assert.equal(game.dice, null);
});

test('outside tokens produce multiple legal choices and a normal move passes the turn', () => {
  const game = newGame(players);
  game.tokens.red = [2, 4, -1, 57];
  const result = roll(game, players, randomFor(1));
  assert.deepEqual(result.legal, [0, 1]);
  move(game, players, 1);
  assert.equal(game.tokens.red[1], 5);
  assert.equal(game.turn, 1);
});

test('no colour may finish a move on the cell immediately behind its own start', () => {
  for (const color of Object.keys(START)) {
    const game = {
      tokens: { [color]: [50, 49, 48, -1] },
    };
    assert.deepEqual(legalTokens(game, color, 1), [1, 2], `${color} may not land on position 51`);
  }
});

test('a same-colour token cannot enter its start while another occupies the cell behind it', () => {
  const game = {
    tokens: { blue: [51, -1, 50, 48] },
  };
  assert.deepEqual(legalTokens(game, 'blue', 6), [0, 2, 3]);
});

test('a token may pass over the forbidden cell and continue into its home lane', () => {
  const game = {
    tokens: { blue: [50, 49, 48, 51] },
  };
  assert.deepEqual(legalTokens(game, 'blue', 2), [0, 2, 3]);
  assert.deepEqual(legalTokens({ tokens: { blue: [51, -1, 48, 49] } }, 'blue', 1), [0, 2, 3]);
});

test('a capture returns the opponent token to base and gives the capturer another roll', () => {
  const game = newGame(players);
  game.tokens.red[0] = 1;
  game.tokens.blue[0] = (2 - START.blue + 52) % 52;
  roll(game, players, randomFor(1));
  const result = move(game, players, 0);
  assert.deepEqual(result.captured, [{ color: 'blue', token: 0, oldPosition: 41 }]);
  assert.equal(game.tokens.blue[0], -1);
  assert.equal(game.turn, 0);
  assert.equal(game.dice, null);
});

test('a capture at the end of the track reports the full reverse route and resets authoritatively', () => {
  const game = newGame(players);
  game.tokens.red[0] = 11;
  game.tokens.blue[0] = 51;
  game.dice = 1;
  game.legal = [0];
  const result = move(game, players, 0);
  assert.deepEqual(result.captured, [{ color: 'blue', token: 0, oldPosition: 51 }]);
  assert.equal(game.tokens.blue[0], -1);
  assert.equal(game.turn, 0);
  assert.equal(game.dice, null);
});

test('a safe square prevents a capture', () => {
  const game = newGame(players);
  game.tokens.red[0] = 7;
  game.tokens.blue[0] = (8 - START.blue + 52) % 52;
  roll(game, players, randomFor(1));
  const result = move(game, players, 0);
  assert.deepEqual(result.captured, []);
  assert.notEqual(game.tokens.blue[0], -1);
  assert.equal(game.turn, 1);
});

test('an exact roll is required to enter the final home position', () => {
  const game = newGame(players);
  game.tokens.red[0] = 56;
  assert.deepEqual(legalTokens(game, 'red', 2), []);
  assert.deepEqual(legalTokens(game, 'red', 1), [0]);
  roll(game, players, randomFor(1));
  move(game, players, 0);
  assert.equal(game.tokens.red[0], 57);
  assert.equal(game.turn, 0);
  assert.equal(game.dice, null);
});

test('bringing the fourth token home declares the winner', () => {
  const game = newGame(players);
  game.tokens.red = [56, 57, 57, 57];
  game.dice = 1;
  game.legal = [0];
  move(game, players, 0);
  assert.equal(game.tokens.red.every((position) => position === 57), true);
  assert.equal(game.winner, 'red');
});

test('all player colors have board starts and distinct dice colors', () => {
  assert.deepEqual(Object.keys(START).sort(), ['blue', 'green', 'red', 'yellow']);
  assert.deepEqual(Object.keys(HOME_COLORS).sort(), ['blue', 'green', 'red', 'yellow']);
  assert.equal(new Set(Object.values(HOME_COLORS)).size, 4);
});

test('the shared quick-message options match the available UI choices', () => {
  assert.deepEqual(QUICK_MESSAGES, [
    '😂 LOL',
    '🎲 Nice roll!',
    '😎 Good move!',
    '😭 Not fair!',
    "🔥 Let's go!",
    '👏 Well played!',
    '😈 Watch out!',
    '🏆 GG!',
  ]);
});
