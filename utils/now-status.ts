import type {
  GameDetails,
  GitHubStats,
  GoodreadsBook,
  MediumPost,
  MusicPlayer,
  TraktWatchedDetail,
} from "~/types/current-vibes";

export type LiveStatusKind =
  | "listening"
  | "playing"
  | "reading"
  | "watching"
  | "lastPlayed"
  | "idle";

export interface LiveStatus {
  kind: LiveStatusKind;
  title: string;
}

export interface GithubNowActivity {
  repo?: string;
  repoUrl?: string;
  username?: string;
  monthLabel?: string;
  monthCount?: number;
  commits?: number;
  year?: number;
}

/** Allow only absolute http(s) URLs from third-party feeds. */
export function httpHref(value: string | undefined | null): string | undefined {
  if (!value?.trim()) return undefined;
  try {
    const url = new URL(value.trim());
    if (url.protocol === "http:" || url.protocol === "https:") {
      return url.href;
    }
  } catch {
    return undefined;
  }
  return undefined;
}

export function isApiError(
  value: unknown,
): value is { status: number; message: string } {
  return Boolean(
    value &&
      typeof value === "object" &&
      "status" in value &&
      "message" in value &&
      typeof (value as { message: unknown }).message === "string",
  );
}

export function validGameDetails(
  value: GameDetails | { status: number; message: string } | null | undefined,
): GameDetails | null {
  if (!value || isApiError(value)) return null;
  return value;
}

export function validGithubStats(
  value: GitHubStats | { status: number; message: string } | null | undefined,
): GitHubStats | null {
  if (!value || isApiError(value)) return null;
  return value;
}

export function validReadingBook(
  value:
    | GoodreadsBook
    | { status: number; message: string }
    | null
    | undefined,
): GoodreadsBook | null {
  if (!value || typeof value !== "object") return null;
  if (isApiError(value) || "message" in value) return null;
  if (typeof value.title !== "string" || !value.title.trim()) return null;
  return value;
}

export function validBlogPost(
  value: MediumPost | { status: number; message: string } | null | undefined,
): MediumPost | null {
  if (!value || isApiError(value)) return null;
  if (typeof value.title !== "string" || !value.title.trim()) return null;
  return value;
}

export function validMusicPlayer(
  value: MusicPlayer | { status: number; message: string } | null | undefined,
): MusicPlayer | null {
  if (!value || isApiError(value)) return null;
  if (!value.player?.name?.trim()) return null;
  return value;
}

export function pickLiveStatus(input: {
  music?: MusicPlayer | null;
  game?: GameDetails | null;
  reading?: GoodreadsBook | null;
  trakt?: TraktWatchedDetail | null;
}): LiveStatus {
  const player = input.music?.player;
  if (player?.is_playing && player.name?.trim()) {
    const title = player.artist?.trim()
      ? `${player.name.trim()} · ${player.artist.trim()}`
      : player.name.trim();
    return { kind: "listening", title };
  }

  if (input.game?.playing?.title?.trim()) {
    return { kind: "playing", title: input.game.playing.title.trim() };
  }

  if (input.reading?.status === "reading" && input.reading.title?.trim()) {
    const title = input.reading.author?.trim()
      ? `${input.reading.title.trim()} · ${input.reading.author.trim()}`
      : input.reading.title.trim();
    return { kind: "reading", title };
  }

  if (input.trakt?.title?.trim()) {
    return { kind: "watching", title: input.trakt.title.trim() };
  }

  if (player?.name?.trim()) {
    const title = player.artist?.trim()
      ? `${player.name.trim()} · ${player.artist.trim()}`
      : player.name.trim();
    return { kind: "lastPlayed", title };
  }

  return { kind: "idle", title: "" };
}

export function githubNowActivity(
  stats: GitHubStats | null | undefined,
): GithubNowActivity | null {
  if (!stats) return null;

  const months = stats.contributionsByMonth ?? [];
  const lastActiveMonth = [...months]
    .reverse()
    .find((month) => month.count > 0);
  const topRepo = stats.topRepos?.find((repo) => repo.label?.trim());

  if (!topRepo && !lastActiveMonth && !(stats.commits > 0)) {
    return null;
  }

  return {
    repo: topRepo?.label,
    repoUrl: topRepo?.url,
    username: stats.username?.trim() || undefined,
    monthLabel: lastActiveMonth?.label,
    monthCount: lastActiveMonth?.count,
    commits: stats.commits > 0 ? stats.commits : undefined,
    year: stats.year,
  };
}

/** GitHub social preview for owner/repo, when the URL is a repository. */
export function githubRepoOpenGraphUrl(
  repoUrl: string | undefined,
): string | undefined {
  const href = httpHref(repoUrl);
  if (!href) return undefined;
  try {
    const url = new URL(href);
    if (url.hostname !== "github.com" && url.hostname !== "www.github.com") {
      return undefined;
    }
    const [owner, repo] = url.pathname.split("/").filter(Boolean);
    if (!owner || !repo) return undefined;
    return `https://opengraph.githubassets.com/1/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}`;
  } catch {
    return undefined;
  }
}

export function githubAvatarUrl(
  username: string | undefined,
): string | undefined {
  const login = username?.trim();
  if (!login || !/^[A-Za-z0-9-]+$/.test(login)) return undefined;
  return `https://github.com/${encodeURIComponent(login)}.png`;
}
