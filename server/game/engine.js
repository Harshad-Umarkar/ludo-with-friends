import { SAFE_CELLS, START } from '../config/board.js';

export function newGame(players) {
  return {
    started: true,
    turn: 0,
    dice: null,
    legal: [],
    message: `${players[0].nickname}'s turn`,
    winner: null,
    tokens: Object.fromEntries(players.map((player) => [player.color, [-1, -1, -1, -1]])),
  };
}

export function legalTokens(game, color, dice) {
  const positions = game.tokens[color];
  const previousStartOccupied = positions.some((position) => position === 51);
  return game.tokens[color].flatMap((position, index) =>
    position === 57 ||
    (position === -1 && dice !== 6) ||
    (position >= 0 && position + dice > 57) ||
    (position >= 0 && position + dice === 51) ||
    (position === -1 && dice === 6 && previousStartOccupied)
      ? []
      : [index],
  );
}

export function roll(game, players, random = Math.random) {
  if (game.winner) throw new Error('The game is already over.');
  const player = players[game.turn];
  const dice = 1 + Math.floor(random() * 6);
  game.dice = dice;
  game.legal = legalTokens(game, player.color, dice);
  if (game.legal.length) game.message = `${player.nickname} rolled ${dice}`;
  else game.message = `${player.nickname} rolled ${dice} - no valid moves`;
  return { dice, legal: game.legal, game };
}

function advance(game, players) {
  game.turn = (game.turn + 1) % players.length;
  game.dice = null;
  game.legal = [];
}

export function resolveNoMove(game, players, turn, dice) {
  if (game.winner || game.turn !== turn || game.dice !== dice || game.legal.length) return false;
  const player = players[game.turn];
  if (dice === 6) {
    game.dice = null;
    game.message = `${player.nickname} rolled a six - roll again`;
  } else {
    advance(game, players);
    game.message = `${players[game.turn].nickname}'s turn`;
  }
  return true;
}

export function move(game, players, index) {
  const player = players[game.turn];
  if (!Number.isInteger(index) || !game.legal.includes(index)) throw new Error('That token cannot move.');
  const dice = game.dice;
  const oldPosition = game.tokens[player.color][index];
  const next = oldPosition === -1 ? 0 : oldPosition + dice;
  game.tokens[player.color][index] = next;
  const captured = [];
  const reachedHome = next === 57;

  if (next >= 0 && next <= 51) {
    const square = (START[player.color] + next) % 52;
    if (!SAFE_CELLS.has(square)) {
      for (const opponent of players) {
        if (opponent.color === player.color) continue;
        game.tokens[opponent.color].forEach((position, token) => {
          if (position >= 0 && position <= 51 && (START[opponent.color] + position) % 52 === square) {
            const eliminatedProgress = position;
            game.tokens[opponent.color][token] = -1;
            captured.push({ color: opponent.color, token, oldPosition: eliminatedProgress });
          }
        });
      }
    }
  }

  if (game.tokens[player.color].every((position) => position === 57)) {
    game.winner = player.color;
    game.message = `${player.nickname} wins!`;
    game.legal = [];
    game.dice = null;
  } else if (dice === 6 || captured.length) {
    game.message = captured.length
      ? `${player.nickname} captured a token${dice === 6 ? ' and rolled a six' : ''} - roll again`
      : `${player.nickname} rolled a six - roll again`;
    game.dice = null;
    game.legal = [];
  } else if (reachedHome) {
    game.message = `${player.nickname} reached Main Home - roll again`;
    game.dice = null;
    game.legal = [];
  } else {
    advance(game, players);
    game.message = `${players[game.turn].nickname}'s turn`;
  }
  return { game, captured, reachedHome };
}
