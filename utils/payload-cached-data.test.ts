import { describe, expect, test } from "bun:test";
import { getPayloadCachedData } from "./payload-cached-data";

type PayloadCacheApp = {
  isHydrating: boolean;
  payload: { data: Record<string, unknown> };
  static: { data: Record<string, unknown> };
};

const app = (overrides: Partial<PayloadCacheApp> = {}): PayloadCacheApp => ({
  isHydrating: false,
  payload: { data: { "home-github-repos": [{ key: "portfolio" }] } },
  static: { data: {} },
  ...overrides,
});

describe("getPayloadCachedData", () => {
  test("reuses SSR payload data after the initial hydration pass", () => {
    expect(
      getPayloadCachedData("home-github-repos", app(), { cause: "initial" }),
    ).toEqual([{ key: "portfolio" }]);
  });

  test("does not block a later manual refresh", () => {
    expect(
      getPayloadCachedData("home-github-repos", app(), {
        cause: "refresh:manual",
      }),
    ).toBeUndefined();
  });

  test("falls back to extracted static payload data", () => {
    expect(
      getPayloadCachedData(
        "home-guestbook",
        app({
          payload: { data: {} },
          static: { data: { "home-guestbook": { entries: [] } } },
        }),
        { cause: "initial" },
      ),
    ).toEqual({ entries: [] });
  });

  test("does not treat an undefined payload entry as cached data", () => {
    expect(
      getPayloadCachedData(
        "empty-github-repos",
        app({
          payload: { data: { "empty-github-repos": undefined } },
        }),
        { cause: "initial" },
      ),
    ).toBeUndefined();
  });
});


