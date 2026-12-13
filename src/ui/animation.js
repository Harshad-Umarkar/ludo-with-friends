import { START, TRACK, YARDS } from "../../server/config/board.js";

const MIN_DURATION_MS = 360;
const MAX_DURATION_MS = 1300;
const MS_PER_CELL = 30;

export function buildReverseRoute(color, position, token) {
  if (
    !Object.prototype.hasOwnProperty.call(START, color) ||
    !Object.prototype.hasOwnProperty.call(YARDS, color) ||
    !Number.isInteger(position) ||
    position < 0 ||
    position >= TRACK.length ||
    !Number.isInteger(token) ||
    token < 0 ||
    token >= YARDS[color].length
  ) {
    return null;
  }

  const route = [];
  for (let progress = position; progress >= 0; progress -= 1) {
    const cell = TRACK[(START[color] + progress) % TRACK.length];
    if (!isValidCell(cell)) return null;
    if (!sameCell(route[route.length - 1], cell)) route.push(cell);
  }

  const yard = YARDS[color][token];
  if (!isValidCell(yard)) return null;
  if (!sameCell(route[route.length - 1], yard)) route.push(yard);

  return route;
}

export function reverseAnimationDuration(route) {
  if (!Array.isArray(route) || route.length < 2) return MIN_DURATION_MS;
  return Math.min(
    MAX_DURATION_MS,
    Math.max(MIN_DURATION_MS, (route.length - 1) * MS_PER_CELL),
  );
}

function isValidCell(cell) {
  return (
    Array.isArray(cell) &&
    cell.length === 2 &&
    cell.every((coordinate) => Number.isInteger(coordinate) && coordinate >= 0 && coordinate < 15)
  );
}

function sameCell(left, right) {
  return left?.[0] === right[0] && left?.[1] === right[1];
}
