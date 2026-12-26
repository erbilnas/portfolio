export const ECOSYSTEM_STATUS_TIMEOUT_MS = 4000;
export const ECOSYSTEM_STATUS_CACHE_TTL_MS = 90_000;
export const ECOSYSTEM_STATUS_CACHE_CONTROL =
  "public, max-age=60, s-maxage=60";

export const ECOSYSTEM_STATUS_TARGETS = [
  { id: "how2", url: "https://how2.erbilnas.com" },
  { id: "skills", url: "https://skills.erbilnas.com" },
  { id: "scripts", url: "https://scripts.erbilnas.com" },
] as const;

export type EcosystemStatusId = (typeof ECOSYSTEM_STATUS_TARGETS)[number]["id"];
export type EcosystemStatusState = "ok" | "degraded" | "down";

export interface EcosystemStatusEntry {
  id: EcosystemStatusId;
  url: string;
  state: EcosystemStatusState;
  status: number | null;
  latencyMs: number | null;
}

export interface EcosystemStatusPayload {
  checkedAt: string;
  services: EcosystemStatusEntry[];
}

const ALLOWED_HOSTS = new Set(
  ECOSYSTEM_STATUS_TARGETS.map((target) => new URL(target.url).hostname),
);

const PRIVATE_HOST_PATTERN =
  /^(localhost|127\.|10\.|192\.168\.|172\.(1[6-9]|2\d|3[0-1])\.|0\.0\.0\.0|\[::1\]|::1)/i;

type FetchLike = (
  input: string,
  init?: RequestInit,
) => Promise<Response>;

interface CacheSlot {
  expiresAt: number;
  value: EcosystemStatusPayload;
}

let cache: CacheSlot | null = null;

export function resetEcosystemStatusCache(): void {
  cache = null;
}

export function isPublicEcosystemUrl(url: string): boolean {
  try {
    const parsed = new URL(url);
    if (parsed.protocol !== "https:") return false;
    if (PRIVATE_HOST_PATTERN.test(parsed.hostname)) return false;
    return ALLOWED_HOSTS.has(parsed.hostname);
  } catch {
    return false;
  }
}

export function classifyEcosystemHttpStatus(
  status: number,
): EcosystemStatusState {
  if (status >= 200 && status < 400) return "ok";
  if (status >= 400 && status < 500) return "degraded";
  return "down";
}

const withTimeout = async (
  fetchImpl: FetchLike,
  url: string,
  init: RequestInit,
  timeoutMs: number,
): Promise<Response> => {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetchImpl(url, { ...init, signal: controller.signal });
  } finally {
    clearTimeout(timer);
  }
};

const probeOnce = async (
  fetchImpl: FetchLike,
  url: string,
  method: "HEAD" | "GET",
  timeoutMs: number,
): Promise<Response> =>
  withTimeout(
    fetchImpl,
    url,
    {
      method,
      redirect: "follow",
      headers: { Accept: "*/*", "User-Agent": "portfolio-ecosystem-status" },
    },
    timeoutMs,
  );

export async function probeEcosystemTarget(
  target: (typeof ECOSYSTEM_STATUS_TARGETS)[number],
  options: {
    fetchImpl?: FetchLike;
    timeoutMs?: number;
    now?: () => number;
  } = {},
): Promise<EcosystemStatusEntry> {
  const fetchImpl = options.fetchImpl ?? fetch;
  const timeoutMs = options.timeoutMs ?? ECOSYSTEM_STATUS_TIMEOUT_MS;
  const now = options.now ?? Date.now;

  if (!isPublicEcosystemUrl(target.url)) {
    return {
      id: target.id,
      url: target.url,
      state: "down",
      status: null,
      latencyMs: null,
    };
  }

  const started = now();
  try {
    let response = await probeOnce(fetchImpl, target.url, "HEAD", timeoutMs);
    if (response.status === 405) {
      response = await probeOnce(fetchImpl, target.url, "GET", timeoutMs);
    }

    const latencyMs = Math.max(0, Math.round(now() - started));
    const finalUrl = response.url || target.url;
    if (!isPublicEcosystemUrl(finalUrl)) {
      return {
        id: target.id,
        url: target.url,
        state: "down",
        status: response.status,
        latencyMs,
      };
    }

    return {
      id: target.id,
      url: target.url,
      state: classifyEcosystemHttpStatus(response.status),
      status: response.status,
      latencyMs,
    };
  } catch {
    return {
      id: target.id,
      url: target.url,
      state: "down",
      status: null,
      latencyMs: Math.max(0, Math.round(now() - started)),
    };
  }
}

export async function resolveEcosystemStatus(
  options: {
    fetchImpl?: FetchLike;
    timeoutMs?: number;
    now?: () => number;
  } = {},
): Promise<EcosystemStatusPayload> {
  const now = options.now ?? Date.now;
  const services = await Promise.all(
    ECOSYSTEM_STATUS_TARGETS.map((target) =>
      probeEcosystemTarget(target, options),
    ),
  );
  return {
    checkedAt: new Date(now()).toISOString(),
    services,
  };
}

export async function getCachedEcosystemStatus(
  options: {
    fetchImpl?: FetchLike;
    timeoutMs?: number;
    now?: () => number;
    ttlMs?: number;
  } = {},
): Promise<EcosystemStatusPayload> {
  const now = options.now ?? Date.now;
  const ttlMs = options.ttlMs ?? ECOSYSTEM_STATUS_CACHE_TTL_MS;
  const current = now();
  if (cache && cache.expiresAt > current) {
    return cache.value;
  }
  const value = await resolveEcosystemStatus(options);
  cache = { expiresAt: current + ttlMs, value };
  return value;
}
