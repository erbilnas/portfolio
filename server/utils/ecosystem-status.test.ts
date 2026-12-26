import { afterEach, describe, expect, test } from "bun:test";
import {
  ECOSYSTEM_STATUS_TARGETS,
  classifyEcosystemHttpStatus,
  getCachedEcosystemStatus,
  isPublicEcosystemUrl,
  probeEcosystemTarget,
  resetEcosystemStatusCache,
  resolveEcosystemStatus,
} from "./ecosystem-status";

afterEach(() => {
  resetEcosystemStatusCache();
});

const jsonResponse = (
  status: number,
  url: string,
  method = "HEAD",
): Response =>
  new Response(null, {
    status,
    headers: { "x-method": method },
  });

describe("ecosystem status allowlist", () => {
  test("only the three public sister sites are targets", () => {
    expect(ECOSYSTEM_STATUS_TARGETS.map((target) => target.url)).toEqual([
      "https://how2.erbilnas.com",
      "https://skills.erbilnas.com",
      "https://scripts.erbilnas.com",
    ]);
  });

  test("rejects private, local, and non-allowlisted hosts", () => {
    expect(isPublicEcosystemUrl("https://how2.erbilnas.com")).toBe(true);
    expect(isPublicEcosystemUrl("http://how2.erbilnas.com")).toBe(false);
    expect(isPublicEcosystemUrl("https://127.0.0.1")).toBe(false);
    expect(isPublicEcosystemUrl("https://localhost")).toBe(false);
    expect(isPublicEcosystemUrl("https://192.168.1.10")).toBe(false);
    expect(isPublicEcosystemUrl("https://10.0.0.8")).toBe(false);
    expect(isPublicEcosystemUrl("https://coolify.erbilnas.com")).toBe(false);
    expect(isPublicEcosystemUrl("https://erbilnas.com")).toBe(false);
  });
});

describe("probeEcosystemTarget", () => {
  test("uses HEAD and records latency for a healthy site", async () => {
    const calls: string[] = [];
    let now = 1_000;
    const result = await probeEcosystemTarget(ECOSYSTEM_STATUS_TARGETS[0], {
      now: () => now,
      fetchImpl: async (url, init) => {
        calls.push(`${init?.method} ${url}`);
        now += 42;
        return jsonResponse(200, url);
      },
    });
    expect(calls).toEqual(["HEAD https://how2.erbilnas.com"]);
    expect(result).toMatchObject({
      id: "how2",
      state: "ok",
      status: 200,
      latencyMs: 42,
    });
  });

  test("falls back to GET when HEAD returns 405", async () => {
    const calls: string[] = [];
    const result = await probeEcosystemTarget(ECOSYSTEM_STATUS_TARGETS[2], {
      fetchImpl: async (url, init) => {
        calls.push(String(init?.method));
        if (init?.method === "HEAD") return jsonResponse(405, url);
        return jsonResponse(200, url, "GET");
      },
    });
    expect(calls).toEqual(["HEAD", "GET"]);
    expect(result.state).toBe("ok");
  });

  test("marks 4xx as degraded and 5xx as down", async () => {
    expect(classifyEcosystemHttpStatus(404)).toBe("degraded");
    expect(classifyEcosystemHttpStatus(503)).toBe("down");

    const degraded = await probeEcosystemTarget(ECOSYSTEM_STATUS_TARGETS[1], {
      fetchImpl: async (url) => jsonResponse(403, url),
    });
    expect(degraded.state).toBe("degraded");
  });

  test("fails soft on timeout or network error", async () => {
    const timedOut = await probeEcosystemTarget(ECOSYSTEM_STATUS_TARGETS[0], {
      timeoutMs: 20,
      fetchImpl: (_url, init) =>
        new Promise((_, reject) => {
          init?.signal?.addEventListener("abort", () => {
            reject(new DOMException("Aborted", "AbortError"));
          });
        }),
    });
    expect(timedOut.state).toBe("down");
    expect(timedOut.status).toBeNull();
  });

  test("never probes a private URL even if a target is tampered with", async () => {
    let called = false;
    const result = await probeEcosystemTarget(
      {
        id: "how2",
        url: "https://127.0.0.1",
      } as (typeof ECOSYSTEM_STATUS_TARGETS)[number],
      {
        fetchImpl: async () => {
          called = true;
          return jsonResponse(200, "https://127.0.0.1");
        },
      },
    );
    expect(called).toBe(false);
    expect(result.state).toBe("down");
  });
});

describe("resolveEcosystemStatus", () => {
  test("checks every public target and keeps going if one fails", async () => {
    const seen: string[] = [];
    const payload = await resolveEcosystemStatus({
      fetchImpl: async (url) => {
        seen.push(url);
        if (url.includes("skills")) throw new Error("blocked");
        return jsonResponse(200, url);
      },
    });
    expect(seen.sort()).toEqual(
      [
        "https://how2.erbilnas.com",
        "https://scripts.erbilnas.com",
        "https://skills.erbilnas.com",
      ].sort(),
    );
    expect(payload.services.find((item) => item.id === "skills")?.state).toBe(
      "down",
    );
    expect(payload.services.find((item) => item.id === "how2")?.state).toBe(
      "ok",
    );
  });

  test("reuses the in-memory cache inside the TTL", async () => {
    let calls = 0;
    const fetchImpl = async (url: string) => {
      calls += 1;
      return jsonResponse(200, url);
    };
    await getCachedEcosystemStatus({ fetchImpl, now: () => 1_000, ttlMs: 90_000 });
    await getCachedEcosystemStatus({ fetchImpl, now: () => 20_000, ttlMs: 90_000 });
    expect(calls).toBe(3);
    await getCachedEcosystemStatus({
      fetchImpl,
      now: () => 100_000,
      ttlMs: 90_000,
    });
    expect(calls).toBe(6);
  });
});
