import { createHash } from "node:crypto";

export const WAVE_COUNT_KEY = "count";
export const WAVE_COOLDOWN_MS = 12 * 60 * 60 * 1000;
export const WAVE_GLOBAL_WINDOW_MS = 15 * 60 * 1000;
export const WAVE_GLOBAL_MAX = 40;
const VISITOR_PREFIX = "visitor:";

export interface WaveStorage {
  getItem<T>(key: string): Promise<T | null | undefined>;
  setItem(key: string, value: unknown): Promise<void>;
}

export interface WaveResult {
  count: number;
  accepted: boolean;
}

const memory = {
  count: 0,
  visitors: new Map<string, number>(),
};

let writeChain: Promise<void> = Promise.resolve();
const globalHits: number[] = [];

export function hashVisitorIp(ip: string, salt: string): string {
  return createHash("sha256")
    .update(`${salt}\0${ip || "unknown"}`)
    .digest("hex");
}

export function waveHashSalt(): string {
  return (
    process.env.WAVE_HASH_SALT ||
    process.env.ADMIN_SESSION_SECRET ||
    "erbilnas-wave"
  );
}

function enqueue<T>(work: () => Promise<T>): Promise<T> {
  const run = writeChain.then(work, work);
  writeChain = run.then(
    () => undefined,
    () => undefined,
  );
  return run;
}

async function readCount(storage: WaveStorage | null): Promise<number> {
  if (storage) {
    try {
      const value = await storage.getItem<number>(WAVE_COUNT_KEY);
      if (typeof value === "number" && Number.isFinite(value) && value >= 0) {
        memory.count = Math.floor(value);
        return memory.count;
      }
    } catch {
      // Local or missing mounts fall back to the in-memory total.
    }
  }
  return memory.count;
}

async function writeCount(
  storage: WaveStorage | null,
  count: number,
): Promise<void> {
  memory.count = count;
  if (!storage) return;
  try {
    await storage.setItem(WAVE_COUNT_KEY, count);
  } catch {
    // Keep the in-memory total if durable storage is unavailable.
  }
}

async function readVisitorAt(
  storage: WaveStorage | null,
  hash: string,
): Promise<number> {
  const cached = memory.visitors.get(hash);
  if (typeof cached === "number") return cached;
  if (!storage) return 0;
  try {
    const value = await storage.getItem<number>(`${VISITOR_PREFIX}${hash}`);
    if (typeof value === "number" && Number.isFinite(value)) {
      memory.visitors.set(hash, value);
      return value;
    }
  } catch {
    return 0;
  }
  return 0;
}

async function writeVisitorAt(
  storage: WaveStorage | null,
  hash: string,
  at: number,
): Promise<void> {
  memory.visitors.set(hash, at);
  if (!storage) return;
  try {
    await storage.setItem(`${VISITOR_PREFIX}${hash}`, at);
  } catch {
    // Cooldown still holds in memory for this process.
  }
}

function allowGlobal(now: number): boolean {
  while (globalHits.length && now - globalHits[0]! >= WAVE_GLOBAL_WINDOW_MS) {
    globalHits.shift();
  }
  if (globalHits.length >= WAVE_GLOBAL_MAX) return false;
  globalHits.push(now);
  return true;
}

export function createMemoryWaveStorage(
  seed: Record<string, unknown> = {},
): WaveStorage & { data: Map<string, unknown> } {
  const data = new Map<string, unknown>(Object.entries(seed));
  return {
    data,
    async getItem<T>(key: string) {
      return (data.has(key) ? data.get(key) : null) as T | null;
    },
    async setItem(key: string, value: unknown) {
      data.set(key, value);
    },
  };
}

export function resetWaveRuntimeForTests() {
  memory.count = 0;
  memory.visitors.clear();
  globalHits.length = 0;
  writeChain = Promise.resolve();
}

export async function readWaveCount(
  storage: WaveStorage | null,
): Promise<number> {
  return enqueue(() => readCount(storage));
}

export async function recordWave(options: {
  storage: WaveStorage | null;
  ip: string;
  salt?: string;
  now?: number;
  cooldownMs?: number;
}): Promise<WaveResult> {
  const now = options.now ?? Date.now();
  const cooldownMs = options.cooldownMs ?? WAVE_COOLDOWN_MS;
  const salt = options.salt ?? waveHashSalt();
  const hash = hashVisitorIp(options.ip, salt);

  return enqueue(async () => {
    const count = await readCount(options.storage);
    const last = await readVisitorAt(options.storage, hash);
    if (last && now - last < cooldownMs) {
      return { count, accepted: false };
    }
    if (!allowGlobal(now)) {
      return { count, accepted: false };
    }
    const next = count + 1;
    await writeCount(options.storage, next);
    await writeVisitorAt(options.storage, hash, now);
    return { count: next, accepted: true };
  });
}

export function nitroWaveStorage(): WaveStorage | null {
  try {
    return useStorage("wave");
  } catch {
    return null;
  }
}
