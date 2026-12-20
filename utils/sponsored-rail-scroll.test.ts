import { describe, expect, test } from "bun:test";
import { railItemScrollDelta } from "./sponsored-rail-scroll";

describe("railItemScrollDelta", () => {
  test("skips scrolling when the card is comfortably inside the strip", () => {
    expect(railItemScrollDelta(0, 390, 24, 180)).toBe(0);
  });

  test("returns a left delta when the card sits against the left edge", () => {
    expect(railItemScrollDelta(0, 390, 4, 160)).toBe(-8);
  });

  test("returns a right delta when the card sits against the right edge", () => {
    expect(railItemScrollDelta(0, 390, 250, 386)).toBe(8);
  });

  test("returns a left delta when the card is clipped on the left", () => {
    expect(railItemScrollDelta(0, 390, -20, 136)).toBe(-32);
  });
});
