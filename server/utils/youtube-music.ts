import { createHash } from "node:crypto";
import { Agent, fetch as undiciFetch } from "undici";
import type {
  MusicOnRepeatItem,
  MusicRecentTrack,
  SpotifyStats,
} from "~/types/current-vibes";
import {
  buildYoutubeMusicStatsFromPlays,
  emptyYoutubeMusicHistoryState,
  ingestYoutubeMusicSnapshot,
  recordYoutubeMusicSnapshot,
  resetYoutubeMusicHistoryState,
  type StoredYoutubeMusicPlay,
  YOUTUBE_MUSIC_HISTORY_WINDOW_MS,
} from "./youtube-music-history";

const YTM_ORIGIN = "https://music.youtube.com";
const YTM_BROWSE_URL =
  "https://music.youtube.com/youtubei/v1/browse?prettyPrint=false";
/**
 * OAuth must not send the public WEB `key=`. That key belongs to another
 * Google project, and the gateway answers 400 INVALID_ARGUMENT.
 * ytmusicapi appends the key only for browser cookies.
 */
const OAUTH_TOKEN_URL = "https://oauth2.googleapis.com/token";
/** Public WEB_REMIX client key used by YouTube Music web. Cookie auth only. */
const YTM_API_KEY = "AIzaSyC9XL3ZjWTdVeqN_tDtsVXjUldugfkq4A";
const DEFAULT_UA =
  "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/158.0.0.0 Safari/537.36";
const CLIENT_VERSION = "1.20261124.13.00";
/**
 * TV limited-input OAuth tokens get 400 INVALID_ARGUMENT for
 * FEmusic_history on WEB_REMIX and TVHTML5. TVHTML5 + FEmusic_last_played
 * returns recently played tracks. Cookie sessions stay on WEB_REMIX history.
 */
const TV_CLIENT_VERSION = "7.20250923.13.00";
const OAUTH_USER_AGENT =
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64; rv:88.0) Gecko/20100101 Firefox/88.0 Cobalt/Version";
const TOKEN_EXPIRY_SKEW_MS = 60_000;

/** YouTube home Set-Cookie responses exceed Node's default header cap. */
const ytmAgent = new Agent({ maxHeaderSize: 262_144 });

export interface YoutubeMusicTrack {
  name: string;
  artist: string;
  album: { name: string; image: string };
  is_playing: false;
  /** Playable YouTube video id. Absent on cookie history rows. */
  id?: string;
  videoId?: string;
  title?: string;
  albumArt?: string;
  url?: string;
}

export interface YoutubeMusicPayload extends YoutubeMusicTrack {
  stats?: SpotifyStats;
  recentTracks?: MusicRecentTrack[];
  likedSongsCount?: number;
  onRepeat?: MusicOnRepeatItem[];
  trackedPlaysCount?: number;
}

export interface YoutubeMusicConfig {
  cookie?: string;
  authUser?: string;
  datasyncId?: string;
  clientId?: string;
  clientSecret?: string;
  refreshToken?: string;
}

export type YoutubeMusicAuthMode = "oauth" | "cookie" | "unconfigured";

interface YoutubeMusicFetchInit {
  method?: string;
  headers?: Record<string, string>;
  body?: string;
  dispatcher?: unknown;
}

type YoutubeMusicFetch = (
  input: string,
  init?: YoutubeMusicFetchInit,
) => Promise<{
  ok: boolean;
  status: number;
  json: () => Promise<unknown>;
  text: () => Promise<string>;
}>;

interface ResolvedYoutubeMusicConfig {
  cookie: string;
  authUser: string;
  datasyncId: string;
  clientId: string;
  clientSecret: string;
  refreshToken: string;
}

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

function readConfig(
  raw: YoutubeMusicConfig | null | undefined,
): ResolvedYoutubeMusicConfig {
  return {
    cookie: String(raw?.cookie ?? "").trim(),
    authUser: normalizeAuthUser(raw?.authUser),
    datasyncId: String(raw?.datasyncId ?? "").trim(),
    clientId: String(raw?.clientId ?? "").trim(),
    clientSecret: String(raw?.clientSecret ?? "").trim(),
    refreshToken: String(raw?.refreshToken ?? "").trim(),
  };
}

function oauthFieldCount(config: ResolvedYoutubeMusicConfig): number {
  return [config.clientId, config.clientSecret, config.refreshToken].filter(
    Boolean,
  ).length;
}

function oauthReady(config: ResolvedYoutubeMusicConfig): boolean {
  return oauthFieldCount(config) === 3;
}

export function youtubeMusicAuthMode(
  raw: YoutubeMusicConfig | null | undefined,
): YoutubeMusicAuthMode {
  const config = readConfig(raw);
  if (oauthReady(config)) return "oauth";
  if (config.cookie) return "cookie";
  return "unconfigured";
}

/**
 * DATASYNC_ID is `delegated||user` (brand/secondary) or `user||` (primary).
 * SAPISIDHASH `_u` uses the user session id; brand requests also need delegated.
 */
export function parseDatasyncId(raw: string): {
  userSessionId: string | null;
  delegatedSessionId: string | null;
} {
  const value = raw.trim();
  if (!value) return { userSessionId: null, delegatedSessionId: null };

  const sep = value.indexOf("||");
  if (sep === -1) {
    return { userSessionId: value, delegatedSessionId: null };
  }

  const first = value.slice(0, sep).trim();
  const second = value.slice(sep + 2).trim();
  if (second) {
    return { userSessionId: second, delegatedSessionId: first || null };
  }
  return { userSessionId: first || null, delegatedSessionId: null };
}

/**
 * SAPISID authorization for Innertube.
 * Modern: sha1(`${userSessionId} ${ts} ${sid} ${origin}`) → `{ts}_{hex}_u`
 * Classic: sha1(`${ts} ${sid} ${origin}`) → `{ts}_{hex}`
 */
export function sapisidAuthorization(
  cookie: string,
  origin: string,
  userSessionId?: string | null,
): string | null {
  const sapisid =
    cookieValue(cookie, "SAPISID") ||
    cookieValue(cookie, "__Secure-3PAPISID");
  if (!sapisid) return null;

  const timestamp = Math.floor(Date.now() / 1000);
  // Only emit 1P/3P hashes for their own cookies (matches yt-dlp / Chrome).
  const pairs: [string, string | null][] = [
    ["SAPISIDHASH", sapisid],
    ["SAPISID1PHASH", cookieValue(cookie, "__Secure-1PAPISID")],
    ["SAPISID3PHASH", cookieValue(cookie, "__Secure-3PAPISID")],
  ];

  const parts: string[] = [];
  for (const [scheme, sid] of pairs) {
    if (!sid) continue;
    const digest = createHash("sha1")
      .update(
        userSessionId
          ? `${userSessionId} ${timestamp} ${sid} ${origin}`
          : `${timestamp} ${sid} ${origin}`,
      )
      .digest("hex");
    parts.push(
      userSessionId
        ? `${scheme} ${timestamp}_${digest}_u`
        : `${scheme} ${timestamp}_${digest}`,
    );
  }
  return parts.length ? parts.join(" ") : null;
}

interface YoutubeMusicSession {
  userSessionId: string | null;
  delegatedSessionId: string | null;
}

let cachedSession: YoutubeMusicSession | null = null;

async function resolveYoutubeMusicSession(
  cookie: string,
  datasyncId: string,
  fetchImpl: YoutubeMusicFetch,
): Promise<YoutubeMusicSession> {
  if (datasyncId) {
    const parsed = parseDatasyncId(datasyncId);
    cachedSession = parsed;
    return parsed;
  }
  if (cachedSession) return cachedSession;

  try {
    const response = await fetchImpl(`${YTM_ORIGIN}/`, {
      dispatcher: ytmAgent,
      headers: {
        Cookie: cookie,
        "User-Agent": DEFAULT_UA,
        Accept: "text/html,application/xhtml+xml",
      },
    });
    const html = await response.text();
    const match = html.match(/"DATASYNC_ID":"([^"]+)"/);
    const parsed = parseDatasyncId(match?.[1] ?? "");
    if (!parsed.userSessionId) {
      console.warn(
        "[YouTube Music] Could not find DATASYNC_ID on music.youtube.com (cookie may be expired)",
      );
      return { userSessionId: null, delegatedSessionId: null };
    }
    if (!/"LOGGED_IN"\s*:\s*true/.test(html)) {
      console.warn(
        "[YouTube Music] music.youtube.com session is not logged in",
      );
    }
    cachedSession = parsed;
    return parsed;
  } catch (err) {
    console.error("[YouTube Music] DATASYNC_ID fetch failed:", err);
    return { userSessionId: null, delegatedSessionId: null };
  }
}

function runsText(runs: { text?: string }[] | undefined): string {
  if (!Array.isArray(runs)) return "";
  return runs.map((run) => run.text ?? "").join("").trim();
}

function textOf(node: unknown): string {
  if (typeof node === "string") return node.trim();
  if (!node || typeof node !== "object") return "";
  const obj = node as Record<string, unknown>;
  if (typeof obj.simpleText === "string") return obj.simpleText.trim();
  if (typeof obj.content === "string") return obj.content.trim();
  if (Array.isArray(obj.runs)) return runsText(obj.runs as { text?: string }[]);
  return "";
}

function lastThumbnailUrl(thumbs: unknown): string {
  if (!Array.isArray(thumbs) || !thumbs.length) return "";
  let bestIndex = -1;
  let bestArea = 0;
  for (let index = 0; index < thumbs.length; index++) {
    const thumb = thumbs[index] as { width?: number; height?: number };
    const area = (Number(thumb?.width) || 0) * (Number(thumb?.height) || 0);
    if (area > 0 && area >= bestArea) {
      bestArea = area;
      bestIndex = index;
    }
  }
  const chosen = thumbs[bestIndex >= 0 ? bestIndex : thumbs.length - 1] as
    | { url?: string }
    | undefined;
  const first = thumbs[0] as { url?: string } | undefined;
  return chosen?.url || first?.url || "";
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

  return lastThumbnailUrl(thumbs);
}

function collectByKey(
  node: unknown,
  key: string,
  out: Record<string, unknown>[] = [],
): Record<string, unknown>[] {
  if (!node || typeof node !== "object") return out;
  if (Array.isArray(node)) {
    for (const item of node) collectByKey(item, key, out);
    return out;
  }

  const obj = node as Record<string, unknown>;
  const value = obj[key];
  if (value && typeof value === "object" && !Array.isArray(value)) {
    out.push(value as Record<string, unknown>);
  }
  for (const child of Object.values(obj)) collectByKey(child, key, out);
  return out;
}

function trackFromWebRenderer(
  renderer: Record<string, unknown>,
): YoutubeMusicTrack | null {
  const { name, artist, albumName } = parseFlexColumns(renderer);
  if (!name) return null;
  return {
    name,
    artist,
    album: {
      name: albumName,
      image: thumbnailUrl(renderer),
    },
    is_playing: false,
  };
}

function lineParts(line: unknown): string[] {
  const items = (line as { lineRenderer?: { items?: unknown[] } } | undefined)
    ?.lineRenderer?.items;
  if (!Array.isArray(items)) return [];
  return items
    .map((item) =>
      textOf(
        (item as { lineItemRenderer?: { text?: unknown } } | undefined)
          ?.lineItemRenderer?.text,
      ),
    )
    .map((text) => text.trim())
    .filter((text) => text && text !== "•" && text !== "·");
}

function tileVideoId(tile: Record<string, unknown>): string {
  const command = tile.onSelectCommand as
    | { watchEndpoint?: { videoId?: unknown } }
    | undefined;
  const videoId = command?.watchEndpoint?.videoId;
  return typeof videoId === "string" ? videoId.trim() : "";
}

function trackFromTvTile(
  tile: Record<string, unknown>,
): YoutubeMusicTrack | null {
  // Playlists such as "Liked Music" have no watchEndpoint.videoId.
  const videoId = tileVideoId(tile);
  if (!videoId) return null;

  const metadata = (
    tile.metadata as { tileMetadataRenderer?: Record<string, unknown> } | undefined
  )?.tileMetadataRenderer;
  const trackHeader = (
    tile.header as { trackTileHeaderRenderer?: Record<string, unknown> } | undefined
  )?.trackTileHeaderRenderer;
  const header = metadata ?? trackHeader;
  if (!header) return null;

  const name = textOf(header.title);
  if (!name) return null;

  const lines = Array.isArray(header.lines) ? header.lines : [];
  const artist = lineParts(lines[0])
    .filter((part) => !/^\d+:\d{2}$/.test(part))
    .join(" ")
    .trim();

  const tileHeader = (
    tile.header as { tileHeaderRenderer?: { thumbnail?: { thumbnails?: unknown } } } | undefined
  )?.tileHeaderRenderer;
  const image = lastThumbnailUrl(tileHeader?.thumbnail?.thumbnails);
  const url = `${YTM_ORIGIN}/watch?v=${encodeURIComponent(videoId)}`;

  return {
    id: videoId,
    videoId,
    name,
    title: name,
    artist,
    albumArt: image,
    url,
    album: { name: "", image },
    is_playing: false,
  };
}

function trackFromLockup(
  lockup: Record<string, unknown>,
): YoutubeMusicTrack | null {
  const contentType = String(lockup.contentType ?? "");
  if (
    contentType &&
    contentType !== "LOCKUP_CONTENT_TYPE_MUSIC" &&
    contentType !== "LOCKUP_CONTENT_TYPE_VIDEO"
  ) {
    return null;
  }

  const metadata = (
    lockup.metadata as { lockupMetadataViewModel?: Record<string, unknown> } | undefined
  )?.lockupMetadataViewModel;
  const name = textOf(metadata?.title);
  if (!name) return null;

  const rows =
    (
      metadata?.metadata as
        | {
            contentMetadataViewModel?: {
              metadataRows?: { metadataParts?: { text?: { content?: string } }[] }[];
            };
          }
        | undefined
    )?.contentMetadataViewModel?.metadataRows ?? [];
  const artist = String(rows[0]?.metadataParts?.[0]?.text?.content ?? "").trim();
  const imageSources = (
    lockup.contentImage as
      | {
          thumbnailViewModel?: { image?: { sources?: unknown } };
        }
      | undefined
  )?.thumbnailViewModel?.image?.sources;

  return {
    name,
    artist,
    album: { name: "", image: lastThumbnailUrl(imageSources) },
    is_playing: false,
  };
}

function dedupeByVideoId(tracks: YoutubeMusicTrack[]): YoutubeMusicTrack[] {
  const seen = new Set<string>();
  const unique: YoutubeMusicTrack[] = [];
  for (const track of tracks) {
    const videoId = track.videoId;
    if (videoId) {
      if (seen.has(videoId)) continue;
      seen.add(videoId);
    }
    unique.push(track);
  }
  return unique;
}

function parseHistoryTracks(data: unknown): YoutubeMusicTrack[] {
  const web = collectByKey(data, "musicResponsiveListItemRenderer")
    .map(trackFromWebRenderer)
    .filter((track): track is YoutubeMusicTrack => track !== null);
  if (web.length) return web;

  const tiles = dedupeByVideoId(
    collectByKey(data, "tileRenderer")
      .map(trackFromTvTile)
      .filter((track): track is YoutubeMusicTrack => track !== null),
  );
  if (tiles.length) return tiles;

  return collectByKey(data, "lockupViewModel")
    .map(trackFromLockup)
    .filter((track): track is YoutubeMusicTrack => track !== null);
}

/** Full history/last-played list. Production uses fetchYoutubeMusic. */
export function parseYoutubeMusicHistoryTracks(
  data: unknown,
): YoutubeMusicTrack[] {
  return parseHistoryTracks(data);
}

/** Exposed for a tiny self-check; production uses fetchYoutubeMusic. */
export function parseYoutubeMusicHistory(
  data: unknown,
): YoutubeMusicTrack | null {
  return parseHistoryTracks(data)[0] ?? null;
}

const RECENT_TRACK_LIMIT = 8;
const ON_REPEAT_LIMIT = 5;
const ON_REPEAT_MIN_PLAYS = 2;
const VIDEO_ID = /^[A-Za-z0-9_-]{11}$/;

function normalizeTrackPart(value: string): string {
  return value.trim().toLowerCase().replace(/\s+/g, " ");
}

function watchUrlForId(id: string | undefined): string | undefined {
  const videoId = id?.trim() ?? "";
  if (!VIDEO_ID.test(videoId)) return undefined;
  return `${YTM_ORIGIN}/watch?v=${encodeURIComponent(videoId)}`;
}

function watchUrlForTrack(track: YoutubeMusicTrack): string | undefined {
  return track.url || watchUrlForId(track.videoId || track.id);
}

function sameTrack(a: YoutubeMusicTrack, b: YoutubeMusicTrack): boolean {
  const aId = a.videoId || a.id;
  const bId = b.videoId || b.id;
  if (aId && bId && aId === bId) return true;
  const name = normalizeTrackPart(a.name);
  return (
    name.length > 0 &&
    name === normalizeTrackPart(b.name) &&
    normalizeTrackPart(a.artist) === normalizeTrackPart(b.artist)
  );
}

/** Tracks after the featured row, so the hero is not listed again. */
export function recentYoutubeMusicTracks(
  tracks: YoutubeMusicTrack[],
  limit = RECENT_TRACK_LIMIT,
): MusicRecentTrack[] {
  const featured = tracks[0];
  if (!featured) return [];
  const recent: MusicRecentTrack[] = [];
  for (const track of tracks.slice(1)) {
    if (sameTrack(track, featured) || !track.name.trim()) continue;
    const id = (track.videoId || track.id)?.trim();
    const url = watchUrlForTrack(track);
    recent.push({
      ...(id ? { id } : {}),
      name: track.name.trim(),
      artist: track.artist.trim(),
      image: track.albumArt || track.album.image || "",
      ...(url ? { url } : {}),
    });
    if (recent.length >= limit) break;
  }
  return recent;
}

function collectStrings(node: unknown, out: string[] = []): string[] {
  if (typeof node === "string") {
    const text = node.trim();
    if (text) out.push(text);
    return out;
  }
  if (!node || typeof node !== "object") return out;
  if (Array.isArray(node)) {
    for (const item of node) collectStrings(item, out);
    return out;
  }
  for (const value of Object.values(node as Record<string, unknown>)) {
    collectStrings(value, out);
  }
  return out;
}

/** "4,278 songs" / "1 song" → integer. The last count wins. Ignores the account name. */
export function parseSongCount(text: string): number | undefined {
  const matches = text.matchAll(/(\d[\d.,\s\u00a0\u202f]*)\s+songs?\b/gi);
  let last: number | undefined;
  for (const match of matches) {
    const digits = match[1]?.replace(/\D/g, "") ?? "";
    if (!digits) continue;
    const value = Number(digits);
    if (Number.isSafeInteger(value)) last = value;
  }
  return last;
}

/**
 * Song count from the Liked Music playlist tile in FEmusic_last_played.
 * Song tiles have a watch id and are ignored.
 */
export function parseLikedSongsCount(data: unknown): number | undefined {
  for (const tile of collectByKey(data, "tileRenderer")) {
    const metadata = (
      tile.metadata as { tileMetadataRenderer?: Record<string, unknown> } | undefined
    )?.tileMetadataRenderer;
    const title = textOf(metadata?.title);
    if (!/^liked music$/i.test(title)) continue;
    const count = parseSongCount(collectStrings(metadata?.lines ?? tile).join(" "));
    if (count !== undefined) return count;
  }
  return undefined;
}

/** Repeated tracks from the 30-day log. One-play rows are left out. */
export function buildYoutubeMusicOnRepeat(
  plays: StoredYoutubeMusicPlay[],
  nowMs = Date.now(),
  limit = ON_REPEAT_LIMIT,
): { onRepeat: MusicOnRepeatItem[]; trackedPlaysCount: number } {
  const cutoff = nowMs - YOUTUBE_MUSIC_HISTORY_WINDOW_MS;
  const recent = plays.filter(
    (play) => Number.isFinite(play.playedAt) && play.playedAt >= cutoff,
  );
  const songs = new Map<
    string,
    { label: string; subtitle?: string; plays: number; latest: number; url?: string }
  >();

  for (const play of recent) {
    const label = play.name.trim();
    if (!label) continue;
    const subtitle = play.artist.trim() || undefined;
    const url = watchUrlForId(play.key);
    const prev = songs.get(play.key);
    if (!prev) {
      songs.set(play.key, {
        label,
        subtitle,
        plays: 1,
        latest: play.playedAt,
        url,
      });
      continue;
    }
    prev.plays += 1;
    if (play.playedAt >= prev.latest) {
      prev.latest = play.playedAt;
      prev.label = label;
      if (subtitle) prev.subtitle = subtitle;
      if (url) prev.url = url;
    }
  }

  const onRepeat = [...songs.values()]
    .filter((row) => row.plays >= ON_REPEAT_MIN_PLAYS)
    .sort((a, b) => {
      if (b.plays !== a.plays) return b.plays - a.plays;
      if (b.latest !== a.latest) return b.latest - a.latest;
      return a.label.localeCompare(b.label, undefined, { sensitivity: "base" });
    })
    .slice(0, limit)
    .map((row) => ({
      label: row.label,
      ...(row.subtitle ? { subtitle: row.subtitle } : {}),
      plays: row.plays,
      ...(row.url ? { url: row.url } : {}),
    }));

  return { onRepeat, trackedPlaysCount: recent.length };
}

function decoratePayload(
  track: YoutubeMusicTrack,
  tracks: YoutubeMusicTrack[],
  browseData: unknown,
  plays: StoredYoutubeMusicPlay[],
  nowMs: number,
  stats: SpotifyStats | undefined,
): YoutubeMusicPayload {
  const recentTracks = recentYoutubeMusicTracks(tracks);
  const likedSongsCount = parseLikedSongsCount(browseData);
  const { onRepeat, trackedPlaysCount } = buildYoutubeMusicOnRepeat(plays, nowMs);
  const url = watchUrlForTrack(track);
  return {
    ...track,
    ...(url ? { url } : {}),
    ...(stats ? { stats } : {}),
    ...(recentTracks.length ? { recentTracks } : {}),
    ...(likedSongsCount !== undefined ? { likedSongsCount } : {}),
    ...(onRepeat.length ? { onRepeat } : {}),
    trackedPlaysCount,
  };
}

/**
 * One-shot chart for a single list. Production fetches go through
 * `ingestYoutubeMusicSnapshot` so counts survive across requests.
 */
export function buildYoutubeMusicStatsFromHistory(
  tracks: YoutubeMusicTrack[],
  limit = 8,
  nowMs = Date.now(),
): SpotifyStats | undefined {
  if (!tracks.length) return undefined;
  const seeded = recordYoutubeMusicSnapshot(
    emptyYoutubeMusicHistoryState(),
    tracks,
    nowMs,
  );
  return buildYoutubeMusicStatsFromPlays(seeded.plays, nowMs, limit);
}

interface BrowseResult {
  ok: boolean;
  status: number;
  data: unknown;
}

async function browseMusicHistory(
  cookie: string,
  authorization: string,
  authUser: string,
  delegatedSessionId: string | null,
  fetchImpl: YoutubeMusicFetch,
): Promise<BrowseResult> {
  const userContext: Record<string, string> = {};
  if (delegatedSessionId) {
    // Brand / secondary channel: history is scoped to onBehalfOfUser.
    userContext.onBehalfOfUser = delegatedSessionId;
  }

  const response = await fetchImpl(`${YTM_BROWSE_URL}&key=${YTM_API_KEY}`, {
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
        user: userContext,
      },
      browseId: "FEmusic_history",
    }),
  });

  if (!response.ok) {
    return { ok: false, status: response.status, data: null };
  }

  return { ok: true, status: response.status, data: await response.json() };
}

async function readJsonObject(
  response: { json: () => Promise<unknown> },
): Promise<Record<string, unknown>> {
  try {
    const parsed = await response.json();
    if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) {
      return parsed as Record<string, unknown>;
    }
  } catch {
    // Token and browse errors sometimes return an empty body.
  }
  return {};
}

interface FreshAccessToken {
  accessToken: string;
  expiresInSec: number;
}

async function exchangeRefreshToken(
  config: ResolvedYoutubeMusicConfig,
  fetchImpl: YoutubeMusicFetch,
): Promise<FreshAccessToken | null> {
  const body = new URLSearchParams({
    client_id: config.clientId,
    client_secret: config.clientSecret,
    refresh_token: config.refreshToken,
    grant_type: "refresh_token",
  });

  const response = await fetchImpl(OAUTH_TOKEN_URL, {
    method: "POST",
    headers: {
      Accept: "application/json",
      "Content-Type": "application/x-www-form-urlencoded",
      "User-Agent": OAUTH_USER_AGENT,
    },
    body: body.toString(),
  });
  const payload = await readJsonObject(response);
  const accessToken =
    typeof payload.access_token === "string" ? payload.access_token : "";
  if (!response.ok || !accessToken) {
    const error =
      typeof payload.error === "string" ? payload.error : "token_refresh_failed";
    console.warn(
      "[YouTube Music] OAuth token refresh failed:",
      JSON.stringify({ status: response.status, error }),
    );
    return null;
  }

  const expiresInSec = Number(payload.expires_in);
  return {
    accessToken,
    expiresInSec:
      Number.isFinite(expiresInSec) && expiresInSec > 0 ? expiresInSec : 3600,
  };
}

interface CachedAccessToken {
  accessToken: string;
  expiresAtMs: number;
}

let cachedAccess: CachedAccessToken | null = null;
let refreshInflight: Promise<string | null> | null = null;
let refreshGeneration = 0;

/** Test hook. Clears the access token, DATASYNC session, and in-memory play log. */
export function resetYoutubeMusicAuthState(): void {
  cachedAccess = null;
  refreshInflight = null;
  refreshGeneration = 0;
  cachedSession = null;
  resetYoutubeMusicHistoryState();
}

async function getOauthAccessToken(
  config: ResolvedYoutubeMusicConfig,
  fetchImpl: YoutubeMusicFetch,
  now: () => number,
  force = false,
): Promise<string | null> {
  if (
    !force &&
    cachedAccess &&
    cachedAccess.expiresAtMs - now() > TOKEN_EXPIRY_SKEW_MS
  ) {
    return cachedAccess.accessToken;
  }

  // Concurrent callers share one refresh. A forced refresh (401) does not
  // reuse a token request that is already in flight.
  if (!force && refreshInflight) return refreshInflight;

  const generation = ++refreshGeneration;
  const started = now();
  const run = exchangeRefreshToken(config, fetchImpl).then((fresh) => {
    if (generation !== refreshGeneration) return fresh?.accessToken ?? null;
    if (!fresh) {
      cachedAccess = null;
      return null;
    }
    cachedAccess = {
      accessToken: fresh.accessToken,
      expiresAtMs: started + fresh.expiresInSec * 1000,
    };
    return fresh.accessToken;
  });

  let wrapped: Promise<string | null>;
  wrapped = run.finally(() => {
    if (refreshInflight === wrapped) refreshInflight = null;
  });
  refreshInflight = wrapped;
  return wrapped;
}

async function browseMusicHistoryOauth(
  accessToken: string,
  config: ResolvedYoutubeMusicConfig,
  fetchImpl: YoutubeMusicFetch,
  nowMs: number,
): Promise<BrowseResult> {
  const session = parseDatasyncId(config.datasyncId);
  const context: Record<string, unknown> = {
    client: {
      clientName: "TVHTML5",
      clientVersion: TV_CLIENT_VERSION,
      hl: "en",
    },
  };
  if (session.delegatedSessionId) {
    context.user = { onBehalfOfUser: session.delegatedSessionId };
  }

  const response = await fetchImpl(YTM_BROWSE_URL, {
    dispatcher: ytmAgent,
    method: "POST",
    headers: {
      Accept: "*/*",
      "Content-Type": "application/json",
      Authorization: `Bearer ${accessToken}`,
      Origin: YTM_ORIGIN,
      "X-Goog-Request-Time": String(Math.floor(nowMs / 1000)),
      "X-Goog-AuthUser": config.authUser,
      "User-Agent": OAUTH_USER_AGENT,
      Cookie: "SOCS=CAI",
    },
    body: JSON.stringify({
      context,
      browseId: "FEmusic_last_played",
    }),
  });

  if (!response.ok) {
    return { ok: false, status: response.status, data: null };
  }
  return { ok: true, status: response.status, data: await response.json() };
}

async function payloadFromTracks(
  tracks: YoutubeMusicTrack[],
  browseData: unknown,
  nowMs: number,
): Promise<YoutubeMusicPayload | null> {
  const track = tracks[0];
  if (!track) return null;

  try {
    const history = await ingestYoutubeMusicSnapshot(tracks, nowMs);
    return decoratePayload(
      track,
      tracks,
      browseData,
      history.plays,
      nowMs,
      buildYoutubeMusicStatsFromPlays(history.plays, nowMs),
    );
  } catch (err) {
    console.error("[YouTube Music] Could not record play history:", err);
    const seeded = recordYoutubeMusicSnapshot(
      emptyYoutubeMusicHistoryState(),
      tracks,
      nowMs,
    );
    return decoratePayload(
      track,
      tracks,
      browseData,
      seeded.plays,
      nowMs,
      buildYoutubeMusicStatsFromPlays(seeded.plays, nowMs),
    );
  }
}

async function fetchViaOauth(
  config: ResolvedYoutubeMusicConfig,
  fetchImpl: YoutubeMusicFetch,
  now: () => number,
): Promise<YoutubeMusicPayload | null> {
  let token = await getOauthAccessToken(config, fetchImpl, now, false);
  if (!token) return null;

  let result = await browseMusicHistoryOauth(token, config, fetchImpl, now());
  if (result.status === 401) {
    const refreshed = await getOauthAccessToken(config, fetchImpl, now, true);
    if (!refreshed) return null;
    token = refreshed;
    result = await browseMusicHistoryOauth(token, config, fetchImpl, now());
  }
  if (!result.ok) {
    console.warn(
      "[YouTube Music] OAuth history browse failed:",
      JSON.stringify({ status: result.status, client: "TVHTML5" }),
    );
    return null;
  }

  const tracks = parseHistoryTracks(result.data);
  if (!tracks.length) {
    console.warn(
      "[YouTube Music] OAuth history browse returned no parseable tracks:",
      JSON.stringify({ client: "TVHTML5" }),
    );
    return null;
  }
  return payloadFromTracks(tracks, result.data, now());
}

async function fetchViaCookie(
  config: ResolvedYoutubeMusicConfig,
  fetchImpl: YoutubeMusicFetch,
  now: () => number,
): Promise<YoutubeMusicPayload | null> {
  if (!config.cookie) {
    console.warn("[YouTube Music] Missing YOUTUBE_MUSIC_COOKIE");
    return null;
  }

  if (
    !cookieValue(config.cookie, "SAPISID") &&
    !cookieValue(config.cookie, "__Secure-3PAPISID")
  ) {
    console.warn(
      "[YouTube Music] YOUTUBE_MUSIC_COOKIE must be the full Cookie header from music.youtube.com (DevTools → Network → cookie). It must include SAPISID or __Secure-3PAPISID — a single token is not enough.",
    );
    return null;
  }

  const session = await resolveYoutubeMusicSession(
    config.cookie,
    config.datasyncId,
    fetchImpl,
  );

  const authModes: Array<{
    label: "modern" | "classic";
    authorization: string;
  }> = [];
  const modern = sapisidAuthorization(
    config.cookie,
    YTM_ORIGIN,
    session.userSessionId,
  );
  if (modern && session.userSessionId) {
    authModes.push({ label: "modern", authorization: modern });
  }
  const classic = sapisidAuthorization(config.cookie, YTM_ORIGIN, null);
  if (classic) {
    authModes.push({ label: "classic", authorization: classic });
  }
  if (!authModes.length) return null;

  let lastStatus = 0;
  for (const mode of authModes) {
    const result = await browseMusicHistory(
      config.cookie,
      mode.authorization,
      config.authUser,
      session.delegatedSessionId,
      fetchImpl,
    );
    lastStatus = result.status;
    if (!result.ok) {
      console.warn(
        "[YouTube Music] History browse failed:",
        JSON.stringify({ status: result.status, auth: mode.label }),
      );
      continue;
    }

    const tracks = parseHistoryTracks(result.data);
    if (!tracks.length) {
      console.warn(
        "[YouTube Music] History browse returned no parseable tracks:",
        JSON.stringify({ auth: mode.label }),
      );
      continue;
    }
    return payloadFromTracks(tracks, result.data, now());
  }

  if (lastStatus) {
    console.warn(
      "[YouTube Music] All history auth modes failed:",
      JSON.stringify({ lastStatus }),
    );
  }
  return null;
}

export async function fetchYoutubeMusicFromConfig(
  raw: YoutubeMusicConfig | null | undefined,
  options?: { fetch?: YoutubeMusicFetch; now?: () => number },
): Promise<YoutubeMusicPayload | null> {
  const fetchImpl = options?.fetch ?? (undiciFetch as YoutubeMusicFetch);
  const now = options?.now ?? Date.now;
  const config = readConfig(raw);

  try {
    if (!oauthReady(config) && oauthFieldCount(config) > 0) {
      console.warn(
        "[YouTube Music] OAuth env is incomplete. Need YOUTUBE_MUSIC_CLIENT_ID, YOUTUBE_MUSIC_CLIENT_SECRET, and YOUTUBE_MUSIC_REFRESH_TOKEN. Falling back to cookie auth.",
      );
    }
    if (oauthReady(config)) return await fetchViaOauth(config, fetchImpl, now);
    return await fetchViaCookie(config, fetchImpl, now);
  } catch (err) {
    console.error("[YouTube Music] fetchYoutubeMusic error:", err);
    return null;
  }
}

export async function fetchYoutubeMusic(): Promise<YoutubeMusicPayload | null> {
  const config = useRuntimeConfig();
  return fetchYoutubeMusicFromConfig(config.youtubeMusic);
}

/** @deprecated use fetchYoutubeMusic */
export async function fetchYoutubeMusicLastTrack(): Promise<YoutubeMusicTrack | null> {
  const payload = await fetchYoutubeMusic();
  if (!payload) return null;
  const {
    stats: _stats,
    recentTracks: _recentTracks,
    likedSongsCount: _likedSongsCount,
    onRepeat: _onRepeat,
    trackedPlaysCount: _trackedPlaysCount,
    ...track
  } = payload;
  return track;
}
