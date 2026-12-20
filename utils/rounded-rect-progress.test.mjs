import assert from "node:assert/strict";
import { test } from "node:test";
import {
  roundedRectPerimeter,
  roundedRectProgressPath,
  strokeDashOffset,
} from "./rounded-rect-progress.ts";

test("rounded rect perimeter uses straight edges plus corner arcs", () => {
  const width = 120;
  const height = 40;
  const radius = 20;
  const expected = 2 * (width + height - 2 * radius) + 2 * Math.PI * radius;
  assert.equal(roundedRectPerimeter(width, height, radius), expected);
});

test("progress path starts at top center and closes", () => {
  const path = roundedRectProgressPath(120, 40, 20, 1);
  assert.match(path, /^M 60 1 /);
  assert.match(path, /H 60$/);
});

test("stroke dashoffset maps 0% to full perimeter and 100% to zero", () => {
  assert.equal(strokeDashOffset(200, 0), 200);
  assert.equal(strokeDashOffset(200, 1), 0);
  assert.equal(strokeDashOffset(200, 0.25), 150);
  assert.equal(strokeDashOffset(200, 2), 0);
});
