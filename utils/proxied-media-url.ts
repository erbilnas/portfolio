import { toProxiedHltbCoverPath } from "./hltb-cover";

/** Hosts served via `/api/image-proxy` (keep in sync with server/api/image-proxy.get.ts). */
const PROXY_HOSTS = new Set([
  "howlongtobeat.com",
  "www.howlongtobeat.com",
  "i.scdn.co",
  "mosaic.scdn.co",
  "image.tmdb.org",
  "images.igdb.com",
  "i.gr-assets.com",
  "images.gr-assets.com",
  "s.gr-assets.com",
  "i.ytimg.com",
  "lh3.googleusercontent.com",
]);

/**
 * Rewrite remote vibes media to same-origin proxy so canvas / WebGL
 * can load with CORS (HLTB, Spotify, YTM, TMDB, Goodreads, etc.).
 */
export function proxiedMediaUrl(src: string): string {
  if (!src || src.startsWith("/") || src.startsWith("data:")) return src;
  const cover = toProxiedHltbCoverPath(src);
  if (cover !== src) return cover;
  try {
    const { hostname } = new URL(src);
    if (
      PROXY_HOSTS.has(hostname) ||
      hostname.endsWith(".gr-assets.com") ||
      hostname.endsWith(".scdn.co") ||
      hostname.endsWith(".googleusercontent.com") ||
      hostname.endsWith(".ytimg.com")
    ) {
      return `/api/image-proxy?url=${encodeURIComponent(src)}`;
    }
  } catch {
    return src;
  }
  return src;
}
