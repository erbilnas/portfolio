import assert from "node:assert/strict";
import { test } from "node:test";
import {
  gameProgressPercent,
  monthActivityBars,
  readingProgressPercent,
} from "./now-feed.ts";

test("readingProgressPercent prefers explicit percentage", () => {
  assert.equal(
    readingProgressPercent({ progressPercentage: 33, progressPage: 10, pages: 200 }),
    33,
  );
  assert.equal(readingProgressPercent({ progressPage: 50, pages: 200 }), 25);
  assert.equal(readingProgressPercent({}), undefined);
});

test("gameProgressPercent converts HLTB hours against completion seconds", () => {
  assert.equal(gameProgressPercent("29.2", 210392), 50);
  assert.equal(gameProgressPercent("108.6", 210392), 100);
  assert.equal(gameProgressPercent("soon", 210392), undefined);
  assert.equal(gameProgressPercent("12", 0), undefined);
});

test("monthActivityBars scales against the busiest month in view", () => {
  const bars = monthActivityBars(
    [
      { label: "Jan", count: 2 },
      { label: "Feb", count: 4 },
      { label: "Mar", count: 0 },
    ],
    8,
  );
  assert.equal(bars.length, 3);
  assert.equal(bars[1]?.ratio, 1);
  assert.equal(bars[0]?.ratio, 0.5);
});
