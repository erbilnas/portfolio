import { describe, expect, test } from "bun:test";
import {
  snowDevicePixelRatio,
  snowFlakeCount,
  snowMotionStep,
  snowUsesMobileThrottle,
} from "./new-year-snow";

describe("snowDevicePixelRatio", () => {
  test("caps retina ratios at 1.5", () => {
    expect(snowDevicePixelRatio(3)).toBe(1.5);
    expect(snowDevicePixelRatio(2)).toBe(1.5);
    expect(snowDevicePixelRatio(1)).toBe(1);
    expect(snowDevicePixelRatio(0)).toBe(1);
  });
});

describe("snowFlakeCount", () => {
  test("uses fewer flakes below the mobile breakpoint", () => {
    expect(snowFlakeCount(390)).toBe(14);
    expect(snowFlakeCount(767)).toBe(14);
    expect(snowFlakeCount(768)).toBe(26);
    expect(snowFlakeCount(1440)).toBe(26);
  });
});

describe("snowUsesMobileThrottle", () => {
  test("throttles animation only on mobile widths", () => {
    expect(snowUsesMobileThrottle(390)).toBe(true);
    expect(snowUsesMobileThrottle(768)).toBe(false);
  });
});

describe("snowMotionStep", () => {
  test("keeps fall speed stable when frames are skipped", () => {
    expect(snowMotionStep(1000 / 60)).toBe(1);
    expect(snowMotionStep(1000 / 30)).toBe(2);
    expect(snowMotionStep(0)).toBe(1);
  });
});
