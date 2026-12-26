export const SOCIAL_STATS_TIMEOUT_MS = 4000;
export const SOCIAL_STATS_CACHE_TTL_MS = 45 * 60 * 1000;
export const SOCIAL_STATS_RETRY_TTL_MS = 60 * 1000;
export const SOCIAL_STATS_CACHE_CONTROL =
  "public, max-age=300, s-maxage=300";
export const SOCIAL_STATS_RETRY_CACHE_CONTROL =
  "public, max-age=60, s-maxage=60";

export interface SocialStatValue {
  count: number;
  kind: "followers";
}

export interface SocialStatsPayload {
  github: SocialStatValue | null;
  x: SocialStatValue | null;
}

export function socialStatsCacheControl(payload: SocialStatsPayload): string {
  return payload.github != null && payload.x != null
    ? SOCIAL_STATS_CACHE_CONTROL
    : SOCIAL_STATS_RETRY_CACHE_CONTROL;
}

export interface SocialStatsConfig {
  githubUsername?: string;
  githubToken?: string;
  githubProfileUrl?: string;
  twitterProfileUrl?: string;
}

type FetchLike = (
  input: string,
  init?: RequestInit,
) => Promise<Response>;

interface CacheSlot {
  expiresAt: number;
  value: SocialStatsPayload;
}

let cache: CacheSlot | null = null;

export function resetSocialStatsCache(): void {
  cache = null;
}

export function emptySocialStats(): SocialStatsPayload {
  return { github: null, x: null };
}

export function parseNonNegativeInt(value: unknown): number | null {
  if (typeof value === "number" && Number.isFinite(value) && value >= 0) {
    return Math.round(value);
  }
  if (typeof value === "string" && value.trim()) {
    const parsed = Number(value.replace(/,/g, "").trim());
    if (Number.isFinite(parsed) && parsed >= 0) return Math.round(parsed);
  }
  return null;
}

export function parseGithubUsername(
  username: string | undefined,
  profileUrl: string | undefined,
): string | null {
  const direct = username?.trim();
  if (direct) return direct;
  if (!profileUrl) return null;
  const match = profileUrl.match(/github\.com\/([^/?#]+)/i);
  return match?.[1] ?? null;
}

export function parseTwitterUsername(
  profileUrl: string | undefined,
): string | null {
  if (!profileUrl) return null;
  const match = profileUrl.match(/(?:twitter|x)\.com\/([^/?#]+)/i);
  const username = match?.[1]?.replace(/^@/, "").trim();
  if (!username || !/^[A-Za-z0-9_]{1,15}$/.test(username)) return null;
  if (["home", "intent", "i", "search", "share"].includes(username.toLowerCase())) {
    return null;
  }
  return username;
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

async function fetchGithubFollowers(
  config: SocialStatsConfig,
  fetchImpl: FetchLike,
  timeoutMs: number,
): Promise<SocialStatValue | null> {
  const username = parseGithubUsername(
    config.githubUsername,
    config.githubProfileUrl,
  );
  if (!username) return null;

  const headers: Record<string, string> = {
    Accept: "application/vnd.github.v3+json",
    "User-Agent": "portfolio-app",
  };
  if (config.githubToken) {
    headers.Authorization = `Bearer ${config.githubToken}`;
  }

  const response = await withTimeout(
    fetchImpl,
    `https://api.github.com/users/${encodeURIComponent(username)}`,
    { headers },
    timeoutMs,
  );
  if (!response.ok) return null;
  const data = (await response.json()) as { followers?: unknown };
  const count = parseNonNegativeInt(data.followers);
  return count == null ? null : { count, kind: "followers" };
}

async function fetchXFollowers(
  config: SocialStatsConfig,
  fetchImpl: FetchLike,
  timeoutMs: number,
): Promise<SocialStatValue | null> {
  const username = parseTwitterUsername(config.twitterProfileUrl);
  if (!username) return null;

  const response = await withTimeout(
    fetchImpl,
    `https://api.fxtwitter.com/${encodeURIComponent(username)}`,
    {
      headers: {
        Accept: "application/json",
        "User-Agent": "portfolio-app",
      },
    },
    timeoutMs,
  );
  if (!response.ok) return null;
  const data = (await response.json()) as {
    user?: { followers?: unknown };
  };
  const count = parseNonNegativeInt(data.user?.followers);
  return count == null ? null : { count, kind: "followers" };
}

async function settleStat(
  task: () => Promise<SocialStatValue | null>,
): Promise<SocialStatValue | null> {
  try {
    return await task();
  } catch {
    return null;
  }
}

export async function resolveSocialStats(
  config: SocialStatsConfig,
  options: {
    fetchImpl?: FetchLike;
    timeoutMs?: number;
  } = {},
): Promise<SocialStatsPayload> {
  const fetchImpl = options.fetchImpl ?? fetch;
  const timeoutMs = options.timeoutMs ?? SOCIAL_STATS_TIMEOUT_MS;
  const [github, x] = await Promise.all([
    settleStat(() => fetchGithubFollowers(config, fetchImpl, timeoutMs)),
    settleStat(() => fetchXFollowers(config, fetchImpl, timeoutMs)),
  ]);
  return { github, x };
}

export async function getCachedSocialStats(
  config: SocialStatsConfig,
  options: {
    fetchImpl?: FetchLike;
    timeoutMs?: number;
    now?: () => number;
    ttlMs?: number;
  } = {},
): Promise<SocialStatsPayload> {
  const now = options.now ?? Date.now;
  const ttlMs = options.ttlMs ?? SOCIAL_STATS_CACHE_TTL_MS;
  const current = now();
  if (cache && cache.expiresAt > current) {
    return cache.value;
  }
  const value = await resolveSocialStats(config, options);
  const complete = value.github != null && value.x != null;
  cache = {
    expiresAt: current + (complete ? ttlMs : SOCIAL_STATS_RETRY_TTL_MS),
    value,
  };
  return value;
}
