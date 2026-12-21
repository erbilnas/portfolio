import { describe, expect, test } from "bun:test";
import {
  isNewYearSeason,
  parseNewYearThemeOverride,
  resolveNewYearTheme,
} from "./new-year-theme";

describe("isNewYearSeason", () => {
  test("is inactive on November 30 in Istanbul", () => {
    expect(isNewYearSeason(new Date("2026-11-30T12:00:00.000Z"))).toBe(false);
  });

  test("is active on December 1 in Istanbul", () => {
    expect(isNewYearSeason(new Date("2026-12-01T12:00:00.000Z"))).toBe(true);
  });

  test("is active on December 14 in Istanbul", () => {
    expect(isNewYearSeason(new Date("2026-12-14T12:00:00.000Z"))).toBe(true);
  });

  test("is active on December 31 in Istanbul", () => {
    expect(isNewYearSeason(new Date("2026-12-31T12:00:00.000Z"))).toBe(true);
  });

  test("is active on January 1 in Istanbul", () => {
    expect(isNewYearSeason(new Date("2027-01-01T12:00:00.000Z"))).toBe(true);
  });

  test("is active on January 31 in Istanbul", () => {
    expect(isNewYearSeason(new Date("2027-01-31T12:00:00.000Z"))).toBe(true);
  });

  test("is inactive on February 1 in Istanbul", () => {
    expect(isNewYearSeason(new Date("2027-02-01T12:00:00.000Z"))).toBe(false);
  });

  test("turns on at Istanbul midnight on December 1 (UTC+3)", () => {
    expect(isNewYearSeason(new Date("2026-11-30T20:59:59.000Z"))).toBe(false);
    expect(isNewYearSeason(new Date("2026-11-30T21:00:00.000Z"))).toBe(true);
  });

  test("turns off at Istanbul midnight on February 1 (UTC+3)", () => {
    expect(isNewYearSeason(new Date("2027-01-31T20:59:59.000Z"))).toBe(true);
    expect(isNewYearSeason(new Date("2027-01-31T21:00:00.000Z"))).toBe(false);
  });
});

describe("resolveNewYearTheme", () => {
  const inSeason = new Date("2026-12-20T12:00:00.000Z");
  const outOfSeason = new Date("2026-06-15T12:00:00.000Z");

  test("auto follows the Istanbul season window", () => {
    expect(resolveNewYearTheme("auto", inSeason)).toBe(true);
    expect(resolveNewYearTheme("auto", outOfSeason)).toBe(false);
  });

  test("on stays enabled outside the season", () => {
    expect(resolveNewYearTheme("on", outOfSeason)).toBe(true);
    expect(resolveNewYearTheme("on", inSeason)).toBe(true);
  });

  test("off stays disabled during the season", () => {
    expect(resolveNewYearTheme("off", inSeason)).toBe(false);
    expect(resolveNewYearTheme("off", outOfSeason)).toBe(false);
  });
});

describe("parseNewYearThemeOverride", () => {
  test("keeps valid overrides and falls back to auto", () => {
    expect(parseNewYearThemeOverride("on")).toBe("on");
    expect(parseNewYearThemeOverride("off")).toBe("off");
    expect(parseNewYearThemeOverride("auto")).toBe("auto");
    expect(parseNewYearThemeOverride("maybe")).toBe("auto");
    expect(parseNewYearThemeOverride(null)).toBe("auto");
  });
});
