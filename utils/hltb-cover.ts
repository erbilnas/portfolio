/**
 * HowLongToBeat game covers. The public image URL now returns a Fastly HTML
 * challenge, so the site fetches bytes with the impit client and serves them
 * from /api/hltb-cover/<file>. This module is the allowlist and the fetch
 * check. It does not construct the HTTP client.
 */

export const HLTB_COVER_ORIGIN = "https://howlongtobeat.com";
export const HLTB_COVER_MAX_BYTES = 5 * 1024 * 1024;
export const HLTB_COVER_CACHE_CONTROL =
  "public, max-age=86400, s-maxage=604800, stale-while-revalidate=604800, immutable";

const COVER_FILE = /^[A-Za-z0-9._-]+\.(jpe?g|png|webp|gif)$/i;
const HOST = "howlongtobeat.com";

export type HltbCoverFetcher = (
  url: string,
  init?: RequestInit,
) => Promise<Response>;

export type HltbCoverResult =
  | { ok: true; filename: string; contentType: string; body: Uint8Array }
  | { ok: false; status: 400 | 404 | 502 };

/** A single cover filename. Rejects traversal, slashes, and other extensions. */
export function hltbCoverFilename(input: string): string | null {
  if (!input || input.length > 200) return null;
  if (/[\u0000-\u001f\u007f\\/?#]/.test(input)) return null;
  if (/%2f|%5c|%00|%2e%2e/i.test(input)) return null;

  let name = input;
  if (name.includes("%")) {
    try {
      name = decodeURIComponent(name);
    } catch {
      return null;
    }
    if (name.includes("%")) {
      try {
        const twice = decodeURIComponent(name);
        if (/[\\/?#\u0000]/.test(twice) || twice.includes("..")) return null;
      } catch {
        return null;
      }
    }
  }

  if (/[\\/?#\u0000]/.test(name) || name.includes("..")) return null;
  if (!COVER_FILE.test(name)) return null;
  return name;
}

/**
 * Filename for an absolute HLTB cover URL.
 * Only https://howlongtobeat.com/games/<file> with no query, userinfo, or port.
 */
export function hltbCoverFileFromUrl(input: string): string | null {
  const trimmed = input.trim();
  if (!trimmed || /[\s\\]/.test(trimmed) || /%2f|%5c|%00/i.test(trimmed)) {
    return null;
  }

  let url: URL;
  try {
    url = new URL(trimmed);
  } catch {
    return null;
  }

  if (url.protocol !== "https:") return null;
  if (url.username || url.password) return null;
  if (url.hostname !== HOST) return null;
  if (url.port) return null;
  if (url.search || url.hash) return null;

  const parts = url.pathname.split("/").filter(Boolean);
  if (parts.length !== 2 || parts[0] !== "games") return null;
  return hltbCoverFilename(parts[1] ?? "");
}

/** Same-origin path, or the original string when it is not an HLTB cover. */
export function toProxiedHltbCoverPath(imageUrl: string): string {
  const file = hltbCoverFileFromUrl(imageUrl);
  if (!file) return imageUrl;
  return `/api/hltb-cover/${file}`;
}

/**
 * Route param check. `rawUrl` is the request target (path + query) so a query
 * string or an encoded slash is rejected even if the router already decoded it.
 */
export function resolveHltbCoverFilename(
  rawUrl: string,
  param: string | string[] | null | undefined,
): string | null {
  if (!rawUrl || rawUrl.includes("?") || rawUrl.includes("#")) return null;
  if (rawUrl.includes("\\") || rawUrl.includes("..")) return null;
  if (/%2f|%5c|%00|%2e%2e/i.test(rawUrl)) return null;

  const joined = Array.isArray(param) ? param.join("/") : (param ?? "");
  if (!joined || joined.includes("/") || joined.includes("\\")) return null;
  return hltbCoverFilename(joined);
}

export function isHltbImageContentType(
  contentType: string | null | undefined,
): boolean {
  const type = contentType?.split(";")[0]?.trim().toLowerCase() ?? "";
  if (!type.startsWith("image/")) return false;
  // A same-origin SVG can execute script. Covers are raster files.
  if (type === "image/svg+xml") return false;
  return true;
}

function acceptForCover(filename: string): string {
  const ext = filename.split(".").pop()?.toLowerCase() ?? "";
  if (ext === "jpg" || ext === "jpeg") return "image/jpeg,image/*;q=0.1";
  if (ext === "png") return "image/png,image/*;q=0.1";
  if (ext === "webp") return "image/webp,image/*;q=0.1";
  if (ext === "gif") return "image/gif,image/*;q=0.1";
  return "image/*";
}

function isMarkup(body: Uint8Array): boolean {
  let index = 0;
  const end = Math.min(body.length, 64);
  while (index < end) {
    const byte = body[index];
    if (byte !== 0x20 && byte !== 0x09 && byte !== 0x0a && byte !== 0x0d) break;
    index += 1;
  }
  return body[index] === 0x3c;
}

async function readCapped(
  response: Response,
  maxBytes: number,
): Promise<Uint8Array | null> {
  const declared = Number(response.headers.get("content-length"));
  if (Number.isFinite(declared) && declared > maxBytes) {
    await response.body?.cancel().catch(() => undefined);
    return null;
  }

  if (!response.body) {
    const buffered = new Uint8Array(await response.arrayBuffer());
    return buffered.byteLength > maxBytes || buffered.byteLength === 0
      ? null
      : buffered;
  }

  const reader = response.body.getReader();
  const chunks: Uint8Array[] = [];
  let total = 0;
  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      if (!value?.byteLength) continue;
      total += value.byteLength;
      if (total > maxBytes) {
        await reader.cancel().catch(() => undefined);
        return null;
      }
      chunks.push(value);
    }
  } catch {
    return null;
  }

  if (total === 0) return null;
  const body = new Uint8Array(total);
  let offset = 0;
  for (const chunk of chunks) {
    body.set(chunk, offset);
    offset += chunk.byteLength;
  }
  return body;
}

function onCoverHost(response: Response, filename: string): boolean {
  if (!response.url) return true;
  try {
    const landed = new URL(response.url);
    return (
      landed.protocol === "https:" &&
      landed.hostname === HOST &&
      landed.pathname === `/games/${filename}` &&
      !landed.search
    );
  } catch {
    return false;
  }
}

/** Fetch one allowlisted cover. `fetchImpl` is hltbFetch in the route, a mock in tests. */
export async function loadHltbCover(
  filename: string,
  fetchImpl: HltbCoverFetcher,
): Promise<HltbCoverResult> {
  const file = hltbCoverFilename(filename);
  if (!file) return { ok: false, status: 400 };

  const upstream = `${HLTB_COVER_ORIGIN}/games/${file}`;
  let response: Response;
  try {
    response = await fetchImpl(upstream, {
      headers: {
        // HLTB content-negotiates. A browser-like Accept returns WebP for a
        // .jpg URL. Prefer the type named by the file.
        Accept: acceptForCover(file),
        Referer: `${HLTB_COVER_ORIGIN}/`,
      },
    });
  } catch {
    return { ok: false, status: 502 };
  }

  if (!onCoverHost(response, file)) {
    await response.body?.cancel().catch(() => undefined);
    return { ok: false, status: 502 };
  }

  if (response.status === 404) {
    await response.body?.cancel().catch(() => undefined);
    return { ok: false, status: 404 };
  }

  if (response.status < 200 || response.status >= 300) {
    await response.body?.cancel().catch(() => undefined);
    return { ok: false, status: 502 };
  }

  const rawType = response.headers.get("content-type");
  if (!isHltbImageContentType(rawType)) {
    await response.body?.cancel().catch(() => undefined);
    return { ok: false, status: 502 };
  }

  const body = await readCapped(response, HLTB_COVER_MAX_BYTES);
  if (!body || isMarkup(body)) return { ok: false, status: 502 };

  return {
    ok: true,
    filename: file,
    contentType: rawType!.split(";")[0]!.trim().toLowerCase(),
    body,
  };
}
