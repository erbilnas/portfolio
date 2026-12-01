/**
 * 30-day YouTube Music play log.
 * FEmusic_last_played only keeps a short deduped list, so each fetch diffs
 * that list against the previous one and appends the tracks that newly
 * reached the top. The log lives in the existing site-settings store.
 */

export const YOUTUBE_MUSIC_HISTORY_KEY = "youtube-music-history-v1";
export const YOUTUBE_MUSIC_HISTORY_WINDOW_MS = 30 * 24 * 60 * 60 * 1000;
export const YOUTUBE_MUSIC_HISTORY_MAX_PLAYS = 5000;
const STATS_LIMIT = 8;

export interface YoutubeMusicSnapshotTrack {
  id?: string;
  name?: string;
  artist?: string;
  album?: { name?: string };
}

export interface StoredYoutubeMusicPlay {
  key: string;
  name: string;
  artist: string;
  albumName: string;
  playedAt: number;
}

export interface YoutubeMusicHistoryState {
  lastSnapshotKeys: string[];
  plays: StoredYoutubeMusicPlay[];
}

export interface YoutubeMusicRankItem {
  label: string;
  /** Bar width, 1–100, relative to the busiest row in this chart. */
  count: number;
  subtitle?: string;
  /** Real play count over the last 30 days. */
  popularity: number;
}

export interface YoutubeMusicHistoryStats {
  topArtistsByMonth: YoutubeMusicRankItem[];
  topTracksByMonth: YoutubeMusicRankItem[];
  topArtistsCount?: number;
  topTracksCount?: number;
  /** Matches `currentVibes.cards.spotifyStats.period.history`. */
  timeRange: "history";
}

interface HistoryStorage {
  getItem: (key: string) => Promise<unknown>;
  setItem: (key: string, value: unknown) => Promise<unknown>;
}

let memoryState: YoutubeMusicHistoryState | null = null;
let writeTail: Promise<void> = Promise.resolve();

export function emptyYoutubeMusicHistoryState(): YoutubeMusicHistoryState {
  return { lastSnapshotKeys: [], plays: [] };
}

/** Test hook. Drops the in-memory log used when Nitro storage is missing. */
export function resetYoutubeMusicHistoryState(): void {
  memoryState = null;
  writeTail = Promise.resolve();
}

function normalizePart(value: unknown): string {
  return String(value ?? "")
    .trim()
    .toLowerCase()
    .replace(/\s+/g, " ");
}

/** `track.id`, or `normalize(name)::normalize(artist)` when the row has no id. */
export function youtubeMusicTrackKey(track: YoutubeMusicSnapshotTrack): string {
  const id = typeof track.id === "string" ? track.id.trim() : "";
  if (id) return id;
  return `${normalizePart(track.name)}::${normalizePart(track.artist)}`;
}

function toPlay(
  track: YoutubeMusicSnapshotTrack,
  playedAt: number,
): StoredYoutubeMusicPlay {
  return {
    key: youtubeMusicTrackKey(track),
    name: String(track.name ?? "").trim(),
    artist: String(track.artist ?? "").trim(),
    albumName: String(track.album?.name ?? "").trim(),
    playedAt,
  };
}

function capPlays(plays: StoredYoutubeMusicPlay[]): StoredYoutubeMusicPlay[] {
  if (plays.length <= YOUTUBE_MUSIC_HISTORY_MAX_PLAYS) return plays;
  return plays
    .slice()
    .sort((a, b) => a.playedAt - b.playedAt)
    .slice(-YOUTUBE_MUSIC_HISTORY_MAX_PLAYS);
}

/**
 * Pure snapshot diff. Does not read or write storage.
 * Same list head as last time means nothing new was played, so a reload
 * does not add another copy of every visible track.
 */
export function recordYoutubeMusicSnapshot(
  state: YoutubeMusicHistoryState,
  tracks: YoutubeMusicSnapshotTrack[],
  nowMs: number,
): YoutubeMusicHistoryState {
  const cutoff = nowMs - YOUTUBE_MUSIC_HISTORY_WINDOW_MS;
  const plays = state.plays.filter(
    (play) => Number.isFinite(play.playedAt) && play.playedAt >= cutoff,
  );
  const incoming = Array.isArray(tracks) ? tracks : [];

  if (!incoming.length) {
    return {
      lastSnapshotKeys: state.lastSnapshotKeys.slice(),
      plays: capPlays(plays),
    };
  }

  const newKeys = incoming.map((track) => youtubeMusicTrackKey(track));
  const previousTop = state.lastSnapshotKeys[0];

  if (!state.lastSnapshotKeys.length) {
    for (const track of incoming) plays.push(toPlay(track, nowMs));
  } else if (newKeys[0] !== previousTop) {
    const prevTopIdx = newKeys.indexOf(previousTop as string);
    let fresh: YoutubeMusicSnapshotTrack[] = [];
    if (prevTopIdx > 0) {
      fresh = incoming.slice(0, prevTopIdx);
    } else if (prevTopIdx === -1) {
      const seen = new Set(state.lastSnapshotKeys);
      const unseen = incoming.filter(
        (track) => !seen.has(youtubeMusicTrackKey(track)),
      );
      // Reordered list whose previous head fell off: count the new head.
      fresh = unseen.length > 0 ? unseen : incoming.slice(0, 1);
    }
    for (const track of fresh) plays.push(toPlay(track, nowMs));
  }

  return {
    lastSnapshotKeys: newKeys,
    plays: capPlays(plays),
  };
}

interface RankBucket {
  label: string;
  subtitle?: string;
  plays: number;
  latest: number;
}

function bump(
  buckets: Map<string, RankBucket>,
  key: string,
  label: string,
  playedAt: number,
  subtitle?: string,
) {
  const prev = buckets.get(key);
  if (!prev) {
    buckets.set(key, { label, subtitle, plays: 1, latest: playedAt });
    return;
  }
  prev.plays += 1;
  if (playedAt >= prev.latest) {
    prev.latest = playedAt;
    prev.label = label;
    if (subtitle) prev.subtitle = subtitle;
  }
}

function rankBuckets(
  buckets: Map<string, RankBucket>,
  limit: number,
): YoutubeMusicRankItem[] {
  const rows = [...buckets.values()];
  const max = Math.max(1, ...rows.map((row) => row.plays));
  return rows
    .sort((a, b) => {
      if (b.plays !== a.plays) return b.plays - a.plays;
      if (b.latest !== a.latest) return b.latest - a.latest;
      return a.label.localeCompare(b.label, undefined, { sensitivity: "base" });
    })
    .slice(0, limit)
    .map((row) => {
      const item: YoutubeMusicRankItem = {
        label: row.label,
        count: Math.max(1, Math.round((row.plays / max) * 100)),
        popularity: row.plays,
      };
      if (row.subtitle) item.subtitle = row.subtitle;
      return item;
    });
}

/** Charts from the accumulated log. `popularity` is the play count. */
export function buildYoutubeMusicStatsFromPlays(
  plays: StoredYoutubeMusicPlay[],
  nowMs = Date.now(),
  limit = STATS_LIMIT,
): YoutubeMusicHistoryStats | undefined {
  const cutoff = nowMs - YOUTUBE_MUSIC_HISTORY_WINDOW_MS;
  const recent = plays.filter(
    (play) => Number.isFinite(play.playedAt) && play.playedAt >= cutoff,
  );
  const artists = new Map<string, RankBucket>();
  const songs = new Map<string, RankBucket>();

  for (const play of recent) {
    const artist = play.artist.trim();
    if (artist) {
      bump(artists, normalizePart(artist), artist, play.playedAt);
    }
    const name = play.name.trim();
    if (!name) continue;
    const subtitle =
      [play.artist, play.albumName]
        .map((part) => part.trim())
        .filter(Boolean)
        .join(" · ") || undefined;
    bump(songs, play.key, name, play.playedAt, subtitle);
  }

  const topArtistsByMonth = rankBuckets(artists, limit);
  const topTracksByMonth = rankBuckets(songs, limit);
  if (!topArtistsByMonth.length && !topTracksByMonth.length) return undefined;

  return {
    topArtistsByMonth,
    topTracksByMonth,
    topArtistsCount: topArtistsByMonth.length || undefined,
    topTracksCount: topTracksByMonth.length || undefined,
    timeRange: "history",
  };
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === "object" && !Array.isArray(value);
}

function parseStoredHistory(raw: unknown): YoutubeMusicHistoryState | null {
  if (!isRecord(raw)) return null;
  if (!Array.isArray(raw.plays) || !Array.isArray(raw.lastSnapshotKeys)) {
    return null;
  }

  const plays: StoredYoutubeMusicPlay[] = [];
  for (const item of raw.plays) {
    if (!isRecord(item)) continue;
    if (typeof item.key !== "string" || typeof item.name !== "string") continue;
    if (typeof item.artist !== "string" || typeof item.playedAt !== "number") {
      continue;
    }
    if (!Number.isFinite(item.playedAt)) continue;
    plays.push({
      key: item.key,
      name: item.name,
      artist: item.artist,
      albumName: typeof item.albumName === "string" ? item.albumName : "",
      playedAt: item.playedAt,
    });
  }

  return {
    lastSnapshotKeys: raw.lastSnapshotKeys.filter(
      (key): key is string => typeof key === "string",
    ),
    plays,
  };
}

function historyStorage(): HistoryStorage | null {
  try {
    return useStorage("site-settings") as HistoryStorage;
  } catch {
    return null;
  }
}

async function loadState(): Promise<YoutubeMusicHistoryState> {
  const storage = historyStorage();
  if (!storage) return memoryState ?? emptyYoutubeMusicHistoryState();

  try {
    const parsed = parseStoredHistory(
      await storage.getItem(YOUTUBE_MUSIC_HISTORY_KEY),
    );
    if (parsed) return parsed;
  } catch (err) {
    console.error("[YouTube Music] Could not read play history:", err);
  }
  return memoryState ?? emptyYoutubeMusicHistoryState();
}

async function applySnapshot(
  tracks: YoutubeMusicSnapshotTrack[],
  nowMs: number,
): Promise<YoutubeMusicHistoryState> {
  const next = recordYoutubeMusicSnapshot(await loadState(), tracks, nowMs);
  memoryState = next;
  const storage = historyStorage();
  if (!storage) return next;

  try {
    await storage.setItem(YOUTUBE_MUSIC_HISTORY_KEY, next);
  } catch (err) {
    console.error("[YouTube Music] Could not persist play history:", err);
  }
  return next;
}

/** Read-modify-write the log. Falls back to memory when storage is absent. */
export function ingestYoutubeMusicSnapshot(
  tracks: YoutubeMusicSnapshotTrack[],
  nowMs = Date.now(),
): Promise<YoutubeMusicHistoryState> {
  const job = writeTail.then(() => applySnapshot(tracks, nowMs));
  writeTail = job.then(
    () => undefined,
    () => undefined,
  );
  return job;
}
