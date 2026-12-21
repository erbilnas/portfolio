import { describe, expect, test } from "bun:test";
import { reducedMotionForHydration } from "./hydration-safe-reduced-motion";

describe("reducedMotionForHydration", () => {
  test("keeps the SSR default until the component is mounted", () => {
    expect(reducedMotionForHydration(false, true)).toBe(false);
    expect(reducedMotionForHydration(false, false)).toBe(false);
    expect(reducedMotionForHydration(true, true)).toBe(true);
    expect(reducedMotionForHydration(true, false)).toBe(false);
  });
});
