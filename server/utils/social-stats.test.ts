import { afterEach, describe, expect, test } from "bun:test";
import {
  emptySocialStats,
  getCachedSocialStats,
  parseGithubUsername,
  parseTwitterUsername,
  resetSocialStatsCache,
  resolveSocialStats,
  socialStatsCacheControl,
} from "./social-stats";

afterEach(() => {
  resetSocialStatsCache();
});

describe("social stats parsing", () => {
  test("reads a GitHub username from config or profile URL", () => {
    expect(parseGithubUsername("erbilnas", undefined)).toBe("erbilnas");
    expect(
      parseGithubUsername(undefined, "https://github.com/erbilnas"),
    ).toBe("erbilnas");
    expect(parseGithubUsername(undefined, undefined)).toBeNull();
  });

  test("reads an X username from twitter or x profile URLs", () => {
    expect(parseTwitterUsername("https://twitter.com/erbilnas")).toBe(
      "erbilnas",
    );
    expect(parseTwitterUsername("https://x.com/erbilnas")).toBe("erbilnas");
    expect(parseTwitterUsername("https://twitter.com/home")).toBeNull();
    expect(parseTwitterUsername(undefined)).toBeNull();
  });
});

describe("resolveSocialStats", () => {
  test("returns live GitHub and X follower counts only", async () => {
    const seen: string[] = [];
    const stats = await resolveSocialStats(
      {
        githubUsername: "erbilnas",
        twitterProfileUrl: "https://twitter.com/erbilnas",
      },
      {
        fetchImpl: async (url) => {
          seen.push(url);
          if (url.includes("api.github.com/users/erbilnas")) {
            return Response.json({ followers: 225 });
          }
          if (url.includes("api.fxtwitter.com/erbilnas")) {
            return Response.json({ user: { followers: 1545 } });
          }
          throw new Error(`unexpected url ${url}`);
        },
      },
    );
    expect(stats).toEqual({
      github: { count: 225, kind: "followers" },
      x: { count: 1545, kind: "followers" },
    });
    expect(seen).toHaveLength(2);
    expect(seen.some((url) => /youtube|steam|linkedin|instagram/i.test(url))).toBe(
      false,
    );
  });

  test("fails soft to null and never fabricates counts", async () => {
    const stats = await resolveSocialStats(
      {
        githubUsername: "erbilnas",
        twitterProfileUrl: "https://twitter.com/erbilnas",
      },
      {
        fetchImpl: async () => {
          throw new Error("blocked");
        },
      },
    );
    expect(stats).toEqual(emptySocialStats());
  });

  test("keeps the other platform when one request fails", async () => {
    const stats = await resolveSocialStats(
      {
        githubUsername: "erbilnas",
        twitterProfileUrl: "https://twitter.com/erbilnas",
      },
      {
        fetchImpl: async (url) => {
          if (url.includes("github")) return Response.json({ followers: 225 });
          throw new Error("x blocked");
        },
      },
    );
    expect(stats.github).toEqual({ count: 225, kind: "followers" });
    expect(stats.x).toBeNull();
  });

  test("caches the payload for the configured TTL", async () => {
    let calls = 0;
    const fetchImpl = async (url: string) => {
      calls += 1;
      if (url.includes("github")) return Response.json({ followers: 10 });
      return Response.json({ user: { followers: 20 } });
    };
    const config = {
      githubUsername: "erbilnas",
      twitterProfileUrl: "https://twitter.com/erbilnas",
    };
    await getCachedSocialStats(config, {
      fetchImpl,
      now: () => 1_000,
      ttlMs: 60_000,
    });
    await getCachedSocialStats(config, {
      fetchImpl,
      now: () => 10_000,
      ttlMs: 60_000,
    });
    expect(calls).toBe(2);
  });

  test("retries sooner when a platform fails soft", async () => {
    let calls = 0;
    const fetchImpl = async (url: string) => {
      calls += 1;
      if (url.includes("github")) return Response.json({ followers: 10 });
      throw new Error("x blocked");
    };
    const config = {
      githubUsername: "erbilnas",
      twitterProfileUrl: "https://twitter.com/erbilnas",
    };
    await getCachedSocialStats(config, {
      fetchImpl,
      now: () => 1_000,
      ttlMs: 60_000,
    });
    await getCachedSocialStats(config, {
      fetchImpl,
      now: () => 30_000,
      ttlMs: 60_000,
    });
    expect(calls).toBe(2);
    await getCachedSocialStats(config, {
      fetchImpl,
      now: () => 62_000,
      ttlMs: 60_000,
    });
    expect(calls).toBe(4);
  });

  test("shortens the HTTP cache when a count is missing", () => {
    expect(
      socialStatsCacheControl({
        github: { count: 225, kind: "followers" },
        x: { count: 1545, kind: "followers" },
      }),
    ).toBe("public, max-age=300, s-maxage=300");
    expect(
      socialStatsCacheControl({
        github: { count: 225, kind: "followers" },
        x: null,
      }),
    ).toBe("public, max-age=60, s-maxage=60");
  });
});
