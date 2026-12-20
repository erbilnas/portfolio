import assert from "node:assert/strict";
import { test } from "node:test";
import {
  formatIstanbulClock,
  formatIstanbulDate,
  istanbulHour,
  localeTag,
} from "./istanbul-clock.ts";

const instant = new Date("2026-12-20T14:05:00.000Z");

test("localeTag maps site locales and falls back to en-GB", () => {
  assert.equal(localeTag("en"), "en-GB");
  assert.equal(localeTag("tr"), "tr-TR");
  assert.equal(localeTag("ja"), "ja-JP");
  assert.equal(localeTag("de"), "en-GB");
});

test("Istanbul clock uses 24-hour Europe/Istanbul time", () => {
  assert.equal(formatIstanbulClock(instant, "en"), "17:05");
  assert.equal(formatIstanbulClock(instant, "tr"), "17:05");
  assert.match(formatIstanbulClock(instant, "ja"), /17:05/);
});

test("Istanbul date stays on the Istanbul calendar day", () => {
  const lateUtc = new Date("2026-12-20T22:30:00.000Z");
  assert.match(formatIstanbulDate(instant, "en"), /20 December 2026/);
  assert.match(formatIstanbulDate(lateUtc, "en"), /21 December 2026/);
});

test("istanbulHour reads the Istanbul hour, not UTC", () => {
  assert.equal(istanbulHour(instant), 17);
  assert.equal(istanbulHour(new Date("2026-12-20T21:00:00.000Z")), 0);
});
