import { describe, expect, test, beforeEach } from "bun:test";
import {
  WAVE_COUNT_KEY,
  createMemoryWaveStorage,
  hashVisitorIp,
  readWaveCount,
  recordWave,
  resetWaveRuntimeForTests,
} from "./wave";

describe("hashVisitorIp", () => {
  test("never returns the raw IP and stays stable for the same salt", () => {
    const hash = hashVisitorIp("203.0.113.10", "salt-a");
    expect(hash).not.toContain("203.0.113.10");
    expect(hash).toHaveLength(64);
    expect(hashVisitorIp("203.0.113.10", "salt-a")).toBe(hash);
    expect(hashVisitorIp("203.0.113.10", "salt-b")).not.toBe(hash);
  });
});

describe("recordWave", () => {
  beforeEach(() => {
    resetWaveRuntimeForTests();
  });

  test("increments a durable count", async () => {
    const storage = createMemoryWaveStorage();
    const first = await recordWave({
      storage,
      ip: "203.0.113.10",
      salt: "test",
      now: 1_000,
    });
    expect(first).toEqual({ count: 1, accepted: true });
    expect(await storage.getItem(WAVE_COUNT_KEY)).toBe(1);
    expect(await readWaveCount(storage)).toBe(1);
  });

  test("rate-limits the same visitor during the cooldown", async () => {
    const storage = createMemoryWaveStorage();
    await recordWave({
      storage,
      ip: "203.0.113.10",
      salt: "test",
      now: 1_000,
      cooldownMs: 5_000,
    });
    const blocked = await recordWave({
      storage,
      ip: "203.0.113.10",
      salt: "test",
      now: 2_000,
      cooldownMs: 5_000,
    });
    expect(blocked).toEqual({ count: 1, accepted: false });

    const later = await recordWave({
      storage,
      ip: "203.0.113.10",
      salt: "test",
      now: 7_000,
      cooldownMs: 5_000,
    });
    expect(later).toEqual({ count: 2, accepted: true });
  });

  test("stores hashed visitor keys rather than raw IPs", async () => {
    const storage = createMemoryWaveStorage();
    await recordWave({
      storage,
      ip: "198.51.100.20",
      salt: "test",
      now: 1_000,
    });
    const keys = [...storage.data.keys()];
    expect(keys.some((key) => key.includes("198.51.100.20"))).toBe(false);
    expect(keys.some((key) => key.startsWith("visitor:"))).toBe(true);
  });

  test("falls back to memory when storage is missing", async () => {
    const first = await recordWave({
      storage: null,
      ip: "203.0.113.8",
      salt: "test",
      now: 1_000,
    });
    expect(first.accepted).toBe(true);
    expect(await readWaveCount(null)).toBe(1);
  });

  test("falls back to memory when storage throws", async () => {
    const storage = {
      async getItem() {
        throw new Error("unavailable");
      },
      async setItem() {
        throw new Error("unavailable");
      },
    };
    const result = await recordWave({
      storage,
      ip: "203.0.113.9",
      salt: "test",
      now: 1_000,
    });
    expect(result).toEqual({ count: 1, accepted: true });
    expect(await readWaveCount(storage)).toBe(1);
  });
});
