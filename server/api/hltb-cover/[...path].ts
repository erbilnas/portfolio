import { hltbFetch } from "~/server/utils/hltb-client";
import {
  HLTB_COVER_CACHE_CONTROL,
  type HltbCoverResult,
  loadHltbCover,
  resolveHltbCoverFilename,
} from "~/utils/hltb-cover";

type CachedCover = { contentType: string; body: Uint8Array };

// ponytail: process-local LRU. Ceiling is 32 covers or 32MB, then the oldest
// entry drops. Upgrade path is a shared cache if more than one Node process
// should share hits. Nitro cachedEventHandler JSON-wraps payloads, which
// corrupts image bytes, so the bytes stay in this map.
const MAX_CACHE_ENTRIES = 32;
const MAX_CACHE_BYTES = 32 * 1024 * 1024;

const cache = new Map<string, CachedCover>();
let cacheBytes = 0;
const inflight = new Map<string, Promise<HltbCoverResult>>();

function cacheGet(key: string): CachedCover | null {
  const hit = cache.get(key);
  if (!hit) return null;
  cache.delete(key);
  cache.set(key, hit);
  return hit;
}

function cacheSet(key: string, value: CachedCover) {
  if (value.body.byteLength > MAX_CACHE_BYTES) return;
  const prev = cache.get(key);
  if (prev) {
    cache.delete(key);
    cacheBytes -= prev.body.byteLength;
  }
  cache.set(key, value);
  cacheBytes += value.body.byteLength;
  while (
    cache.size > MAX_CACHE_ENTRIES ||
    (cacheBytes > MAX_CACHE_BYTES && cache.size > 1)
  ) {
    const oldest = cache.keys().next().value;
    if (!oldest) break;
    const evicted = cache.get(oldest);
    cache.delete(oldest);
    cacheBytes -= evicted?.body.byteLength ?? 0;
  }
}

async function loadOnce(filename: string): Promise<HltbCoverResult> {
  const pending = inflight.get(filename);
  if (pending) return pending;
  const promise = loadHltbCover(filename, hltbFetch).finally(() => {
    inflight.delete(filename);
  });
  inflight.set(filename, promise);
  return promise;
}

function fail(
  statusCode: 400 | 404 | 405 | 502,
  statusMessage: string,
): never {
  throw createError({ statusCode, statusMessage });
}

export default defineEventHandler(async (event) => {
  const method = event.method;
  if (method !== "GET" && method !== "HEAD") {
    setHeader(event, "Allow", "GET, HEAD");
    fail(405, "Method not allowed");
  }

  const rawUrl = [
    event.node.req.originalUrl,
    event.node.req.url,
    event.path,
  ]
    .filter((part): part is string => typeof part === "string" && part.length > 0)
    .join(" ");
  const filename = resolveHltbCoverFilename(
    rawUrl,
    getRouterParam(event, "path"),
  );
  if (!filename) {
    setHeader(event, "Cache-Control", "no-store");
    fail(400, "Invalid cover path");
  }

  const hit = cacheGet(filename);
  const loaded = hit
    ? ({
        ok: true as const,
        filename,
        contentType: hit.contentType,
        body: hit.body,
      } satisfies HltbCoverResult)
    : await loadOnce(filename);

  if (!loaded.ok) {
    if (loaded.status !== 400) {
      console.warn(
        `HLTB cover unavailable (${filename}, status ${loaded.status})`,
      );
    }
    setHeader(event, "Cache-Control", "no-store");
    fail(
      loaded.status,
      loaded.status === 404 ? "Cover not found" : "Cover unavailable",
    );
  }

  if (!hit) {
    cacheSet(filename, { contentType: loaded.contentType, body: loaded.body });
  }

  setHeader(event, "Content-Type", loaded.contentType);
  setHeader(event, "Content-Length", String(loaded.body.byteLength));
  setHeader(event, "Cache-Control", HLTB_COVER_CACHE_CONTROL);
  setHeader(event, "X-Content-Type-Options", "nosniff");
  setHeader(event, "X-Hltb-Cover-Cache", hit ? "HIT" : "MISS");

  if (method === "HEAD") {
    event.node.res.end();
    return;
  }

  return Buffer.from(loaded.body);
});
