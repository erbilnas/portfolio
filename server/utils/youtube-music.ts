import { createHash } from "node:crypto";
import { Agent, fetch as undiciFetch } from "undici";
import type { SpotifyRankItem, SpotifyStats } from "~/types/current-vibes";

const YTM_ORIGIN = "https://music.youtube.com";
const YTM_BROWSE_URL =
  "https://music.youtube.com/youtubei/v1/browse?prettyPrint=false";
/** Public WEB_REMIX client key used by YouTube Music web. */
const YTM_API_KEY = "AIzaSyC9XL3ZjWTdVeqN_tDtsVXjUldugfkq4A";
const DEFAULT_UA =
  "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/158.0.0.0 Safari/537.36";
const CLIENT_VERSION = "1.20261124.13.00";
const STATS_LIMIT = 8;

/** YouTube home Set-Cookie responses exceed Node's default header cap. */
const ytmAgent = new Agent({ maxHeaderSize: 262_144 });

export interface YoutubeMusicTrack {
  name: string;
  artist: string;
  album: { name: string; image: string };
  is_playing: false;
}

export interface YoutubeMusicPayload extends YoutubeMusicTrack {
  stats?: SpotifyStats;
}

let cachedDatasyncId: string | null = null;

function cookieValue(cookie: string, name: string): string | null {
  for (const part of cookie.split(";")) {
    const trimmed = part.trim();
    const eq = trimmed.indexOf("=");
    if (eq === -1) continue;
    if (trimmed.slice(0, eq) === name) return trimmed.slice(eq + 1);
  }
  return null;
}

function normalizeAuthUser(value: unknown): string {
  const raw = String(value ?? "0").trim();
  return /^\d+$/.test(raw) ? raw : "0";
}

/**
 * Modern YTM Authorization:
 * sha1(`${datasyncId} ${timestamp} ${sid} ${origin}`) → `{ts}_{hex}_u`
 * for SAPISIDHASH / SAPISID1PHASH / SAPISID3PHASH.
 */
function sapisidAuthorization(
  cookie: string,
  origin: string,
  datasyncId: string,
): string | null {
  const sapisid =
    cookieValue(cookie, "SAPISID") ||
    cookieValue(cookie, "__Secure-3PAPISID");
  if (!sapisid) return null;

  const timestamp = Math.floor(Date.now() / 1000);
  const pairs: [string, string | null][] = [
    ["SAPISIDHASH", sapisid],
    [
      "SAPISID1PHASH",
      cookieValue(cookie, "__Secure-1PAPISID") || sapisid,
    ],
    [
      "SAPISID3PHASH",
      cookieValue(cookie, "__Secure-3PAPISID") || sapisid,
    ],
  ];

  const parts: string[] = [];
  for (const [scheme, sid] of pairs) {
    if (!sid) continue;
    const digest = createHash("sha1")
      .update(`${datasyncId} ${timestamp} ${sid} ${origin}`)
      .digest("hex");
    parts.push(`${scheme} ${timestamp}_${digest}_u`);
  }
  return parts.length ? parts.join(" ") : null;
}

async function resolveDatasyncId(cookie: string): Promise<string | null> {
  const config = useRuntimeConfig();
  const fromEnv = String(config.youtubeMusic?.datasyncId ?? "")
    .trim()
    .split("||")[0]
    .trim();
  if (fromEnv) {
    cachedDatasyncId = fromEnv;
    return fromEnv;
  }
  if (cachedDatasyncId) return cachedDatasyncId;

  try {
    const response = await undiciFetch(`${YTM_ORIGIN}/`, {
      dispatcher: ytmAgent,
      headers: {
        Cookie: cookie,
        "User-Agent": DEFAULT_UA,
        Accept: "text/html,application/xhtml+xml",
      },
    });
    const html = await response.text();
    const match = html.match(/"DATASYNC_ID":"([^"]+)"/);
    const id = match?.[1]?.split("||")[0]?.trim() || null;
    if (!id) {
      console.warn(
        "[YouTube Music] Could not find DATASYNC_ID on music.youtube.com (cookie may be expired)",
      );
      return null;
    }
    if (!/"LOGGED_IN"\s*:\s*true/.test(html)) {
      console.warn(
        "[YouTube Music] music.youtube.com session is not logged in",
      );
    }
    cachedDatasyncId = id;
    return id;
  } catch (err) {
    console.error("[YouTube Music] DATASYNC_ID fetch failed:", err);
    return null;
  }
}

function runsText(runs: { text?: string }[] | undefined): string {
  if (!Array.isArray(runs)) return "";
  return runs.map((run) => run.text ?? "").join("").trim();
}

function parseFlexColumns(renderer: Record<string, unknown>): {
  name: string;
  artist: string;
  albumName: string;
} {
  const flexColumns = Array.isArray(renderer.flexColumns)
    ? renderer.flexColumns
    : [];

  const columnRuns = (index: number) => {
    const col = flexColumns[index] as
      | {
          musicResponsiveListItemFlexColumnRenderer?: {
            text?: { runs?: { text?: string }[] };
          };
        }
      | undefined;
    return col?.musicResponsiveListItemFlexColumnRenderer?.text?.runs;
  };

  const name = runsText(columnRuns(0));
  const secondary = columnRuns(1) ?? [];
  const parts = secondary
    .map((run) => (run.text ?? "").trim())
    .filter((text) => text && text !== "•" && text !== "·");

  const withoutDuration = parts.filter((part) => !/^\d+:\d{2}$/.test(part));
  const artist = withoutDuration[0] ?? "";
  const albumName = withoutDuration[1] ?? "";

  return { name, artist, albumName };
}

function thumbnailUrl(renderer: Record<string, unknown>): string {
  const thumbs =
    (
      renderer.thumbnail as
        | {
            musicThumbnailRenderer?: {
              thumbnail?: { thumbnails?: { url?: string }[] };
            };
          }
        | undefined
    )?.musicThumbnailRenderer?.thumbnail?.thumbnails ?? [];

  if (!Array.isArray(thumbs) || !thumbs.length) return "";
  return thumbs[thumbs.length - 1]?.url ?? thumbs[0]?.url ?? "";
}

function collectListItems(
  node: unknown,
  out: Record<string, unknown>[] = [],
): Record<string, unknown>[] {
  if (!node || typeof node !== "object") return out;
  if (Array.isArray(node)) {
    for (const item of node) collectListItems(item, out);
    return out;
  }

  const obj = node as Record<string, unknown>;
  if (obj.musicResponsiveListItemRenderer) {
    out.push(obj.musicResponsiveListItemRenderer as Record<string, unknown>);
  }
  for (const value of Object.values(obj)) collectListItems(value, out);
  return out;
}

function parseHistoryTracks(data: unknown): YoutubeMusicTrack[] {
  const tracks: YoutubeMusicTrack[] = [];
  for (const renderer of collectListItems(data)) {
    const { name, artist, albumName } = parseFlexColumns(renderer);
    if (!name) continue;
    tracks.push({
      name,
      artist,
      album: {
        name: albumName,
        image: thumbnailUrl(renderer),
      },
      is_playing: false,
    });
  }
  return tracks;
}

/** Exposed for a tiny self-check; production uses fetchYoutubeMusic. */
export function parseYoutubeMusicHistory(
  data: unknown,
): YoutubeMusicTrack | null {
  return parseHistoryTracks(data)[0] ?? null;
}

function rankByCount(
  counts: Map<string, { count: number; subtitle?: string }>,
  limit: number,
): SpotifyRankItem[] {
  const max = Math.max(1, ...[...counts.values()].map((v) => v.count));
  return [...counts.entries()]
    .sort(
      (a, b) =>
        b[1].count - a[1].count || a[0].localeCompare(b[0], undefined, {
          sensitivity: "base",
        }),
    )
    .slice(0, limit)
    .map(([label, { count, subtitle }]) => ({
      label,
      count: Math.max(1, Math.round((count / max) * 100)),
      subtitle,
      popularity: count,
    }));
}

/** Aggregate recent-history plays into Spotify-shaped top charts. */
export function buildYoutubeMusicStatsFromHistory(
  tracks: YoutubeMusicTrack[],
  limit = STATS_LIMIT,
): SpotifyStats | undefined {
  if (!tracks.length) return undefined;

  const artists = new Map<string, { count: number; subtitle?: string }>();
  const songs = new Map<string, { count: number; subtitle?: string }>();

  for (const track of tracks) {
    const artistKey = track.artist.trim();
    if (artistKey) {
      const prev = artists.get(artistKey);
      artists.set(artistKey, {
        count: (prev?.count ?? 0) + 1,
        subtitle: undefined,
      });
    }

    const songKey = track.name.trim();
    if (songKey) {
      const prev = songs.get(songKey);
      songs.set(songKey, {
        count: (prev?.count ?? 0) + 1,
        subtitle: [track.artist, track.album.name].filter(Boolean).join(" · ") || undefined,
      });
    }
  }

  const topArtistsByMonth = rankByCount(artists, limit);
  const topTracksByMonth = rankByCount(songs, limit);
  if (!topArtistsByMonth.length && !topTracksByMonth.length) return undefined;

  return {
    topArtistsByMonth,
    topTracksByMonth,
    topArtistsCount: topArtistsByMonth.length || undefined,
    topTracksCount: topTracksByMonth.length || undefined,
    timeRange: "history",
  };
}

export async function fetchYoutubeMusic(): Promise<YoutubeMusicPayload | null> {
  const config = useRuntimeConfig();
  const cookie = String(config.youtubeMusic?.cookie ?? "").trim();
  if (!cookie) {
    console.warn("[YouTube Music] Missing YOUTUBE_MUSIC_COOKIE");
    return null;
  }

  if (!cookieValue(cookie, "SAPISID") && !cookieValue(cookie, "__Secure-3PAPISID")) {
    console.warn(
      "[YouTube Music] YOUTUBE_MUSIC_COOKIE must be the full Cookie header from music.youtube.com (DevTools → Network → cookie). It must include SAPISID or __Secure-3PAPISID — a single token is not enough.",
    );
    return null;
  }

  const datasyncId = await resolveDatasyncId(cookie);
  if (!datasyncId) return null;

  const authUser = normalizeAuthUser(config.youtubeMusic?.authUser);
  const authorization = sapisidAuthorization(cookie, YTM_ORIGIN, datasyncId);
  if (!authorization) return null;

  try {
    const response = await undiciFetch(`${YTM_BROWSE_URL}&key=${YTM_API_KEY}`, {
      dispatcher: ytmAgent,
      method: "POST",
      headers: {
        Accept: "*/*",
        "Content-Type": "application/json",
        Cookie: `${cookie}; SOCS=CAI`,
        Authorization: authorization,
        Origin: YTM_ORIGIN,
        "X-Origin": YTM_ORIGIN,
        Referer: `${YTM_ORIGIN}/`,
        "X-Goog-AuthUser": authUser,
        "X-Youtube-Client-Name": "67",
        "X-Youtube-Client-Version": CLIENT_VERSION,
        "User-Agent": DEFAULT_UA,
      },
      body: JSON.stringify({
        context: {
          client: {
            clientName: "WEB_REMIX",
            clientVersion: CLIENT_VERSION,
            hl: "en",
            gl: "TR",
          },
        },
        browseId: "FEmusic_history",
      }),
    });

    if (!response.ok) {
      console.warn(
        "[YouTube Music] History browse failed:",
        JSON.stringify({ status: response.status }),
      );
      return null;
    }

    const data = await response.json();
    const tracks = parseHistoryTracks(data);
    const track = tracks[0];
    if (!track) {
      console.warn(
        "[YouTube Music] History browse returned no parseable tracks",
      );
      return null;
    }

    return {
      ...track,
      stats: buildYoutubeMusicStatsFromHistory(tracks),
    };
  } catch (err) {
    console.error("[YouTube Music] fetchYoutubeMusic error:", err);
    return null;
  }
}

/** @deprecated use fetchYoutubeMusic */
export async function fetchYoutubeMusicLastTrack(): Promise<YoutubeMusicTrack | null> {
  const payload = await fetchYoutubeMusic();
  if (!payload) return null;
  const { stats: _stats, ...track } = payload;
  return track;
}
