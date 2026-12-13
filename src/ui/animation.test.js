import test from "node:test";
import assert from "node:assert/strict";
import { START, TRACK, YARDS } from "../../server/config/board.js";
import { buildReverseRoute, reverseAnimationDuration } from "./animation.js";

const colors = Object.keys(START);

test("reverse routes from short, medium, and long positions end at the correct yard", () => {
  for (const color of colors) {
    for (const position of [1, 25, 51]) {
      const route = buildReverseRoute(color, position, 2);
      assert.ok(route);
      assert.deepEqual(route[0], TRACK[(START[color] + position) % TRACK.length]);
      assert.deepEqual(route[route.length - 1], YARDS[color][2]);
      assert.ok(route.every((cell) => cell.length === 2 && cell.every(Number.isFinite)));
      assert.ok(route.every((cell, index) => index === 0 || cell[0] !== route[index - 1][0] || cell[1] !== route[index - 1][1]));
    }
  }
});

test("reverse animation duration scales with distance but is capped", () => {
  const short = reverseAnimationDuration(buildReverseRoute("red", 1, 0));
  const medium = reverseAnimationDuration(buildReverseRoute("red", 25, 0));
  const long = reverseAnimationDuration(buildReverseRoute("red", 51, 0));
  assert.ok(short < medium);
  assert.ok(medium < long);
  assert.equal(long, 1300);
  assert.ok(long <= 1300);
});

test("invalid capture positions are rejected safely", () => {
  assert.equal(buildReverseRoute("red", -1, 0), null);
  assert.equal(buildReverseRoute("red", 52, 0), null);
  assert.equal(buildReverseRoute("unknown", 1, 0), null);
  assert.equal(buildReverseRoute("red", 1, 4), null);
});
