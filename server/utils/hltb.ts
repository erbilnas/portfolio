export const HLTB_ORIGIN = "https://howlongtobeat.com";
export const DEFAULT_HLTB_USER_ID = 82755;

const RELEASE_CHART_KEYS = [
  "pre1990",
  "year1990s",
  "year2000s",
  "year2010s",
  "year2020s",
] as const;

export interface ReleaseByYear {
  label: string;
  count: number;
}

export interface HltbStats {
  totalHours: number;
  gamesPlayed: number;
  gamesCompleted: number;
  completionRate: number;
  platforms: string[];
  releaseByYear: ReleaseByYear[];
}

interface HltbStatsGameRow {
  release_year?: number | string | null;
  platform?: string | null;
}

export interface HltbUserStatsPageProps {
  userData?: {
    user_id?: number;
    user_platforms?: {
      platform?: string[];
      storefront?: string[];
    };
  };
  userStats?: {
    userStatsSummary?: {
      investedSpAll?: number;
      investedCoAll?: number;
      investedMpAll?: number;
      playthroughCount?: { totalCompletions?: number };
      platformTotal?: number;
      releaseChart?: number[];
    };
    gameList?: HltbStatsGameRow[];
    chart?: {
      platforms?: { platform?: string; count_total?: number }[];
    };
  };
}

export function parseBuildId(html: string): string | null {
  const nextData = html.match(
    /<script id="__NEXT_DATA__"[^>]*>([\s\S]*?)<\/script>/,
  );
  if (nextData?.[1]) {
    try {
      const parsed = JSON.parse(nextData[1]) as { buildId?: unknown };
      if (typeof parsed.buildId === "string" && parsed.buildId.length > 0) {
        return parsed.buildId;
      }
    } catch {
      // The inline payload is not JSON. Fall through to the script URLs.
    }
  }

  const manifest = html.match(
    /\/_next\/static\/([^/"']+)\/_buildManifest\.js/,
  );
  if (manifest?.[1] && manifest[1] !== "chunks") return manifest[1];

  const loose = html.match(/"buildId":"([^"]+)"/);
  return loose?.[1] ?? null;
}

/** Path from the Next build manifest or a page chunk, still containing the user id placeholder. */
export function discoverGamesListPath(source: string): string | null {
  const bracketed = source.match(
    /"(\/api\/user\/\[userId\]\/[^"]*games\/list)"/,
  );
  if (bracketed?.[1]) return bracketed[1];

  const template = source.match(/`(\/api\/user\/\$\{[^}]+\}\/games\/list)`/);
  if (template?.[1]) return template[1].replace(/\$\{[^}]+\}/, "[userId]");

  const literal = source.match(/"(\/api\/[^"]*games\/list)"/);
  return literal?.[1] ?? null;
}

export function toGamesListUrl(
  path: string,
  userId: number,
  origin: string = HLTB_ORIGIN,
): string {
  const replaced = path
    .replaceAll("[userId]", String(userId))
    .replace(/\$\{[^}]+\}/g, String(userId));
  if (replaced.startsWith("http://") || replaced.startsWith("https://")) {
    return replaced;
  }
  return `${origin}${replaced.startsWith("/") ? "" : "/"}${replaced}`;
}

export function defaultGamesListUrl(userId: number = DEFAULT_HLTB_USER_ID): string {
  return `${HLTB_ORIGIN}/api/user/${userId}/games/list`;
}

/** Configured URL first, then a live discovery, then the known default. */
export function gamesListCandidates(
  configured: string | null | undefined,
  discovered: string | null | undefined,
  userId: number = DEFAULT_HLTB_USER_ID,
): string[] {
  const seen = new Set<string>();
  const urls: string[] = [];
  for (const url of [configured, discovered, defaultGamesListUrl(userId)]) {
    const trimmed = url?.trim();
    if (!trimmed || seen.has(trimmed)) continue;
    seen.add(trimmed);
    urls.push(trimmed);
  }
  return urls;
}

export function isJsonContentType(
  contentType: string | null | undefined,
): boolean {
  return Boolean(contentType?.toLowerCase().includes("application/json"));
}

export function hltbNonJsonMessage(
  status: number,
  contentType: string | null | undefined,
): string {
  const type = contentType?.split(";")[0]?.trim() || "missing";
  return `HLTB returned non-JSON (status ${status}, content-type ${type})`;
}

export function buildGamesListBody(
  userId: number,
  list: string,
  sortBy: string,
) {
  return {
    user_id: userId,
    toggleType: "Single List",
    lists: [list],
    set_playstyle: "comp_plus",
    name: "",
    platform: { mode: "include" as const, values: [] as string[] },
    storefront: { mode: "include" as const, values: [] as string[] },
    sortBy,
    sortFlip: 0,
    view: "",
    random: 0,
    limit: 1,
    currentUserHome: false,
  };
}

function buildReleaseByYearFromGames(
  gameList: HltbStatsGameRow[],
): ReleaseByYear[] {
  const counts = [0, 0, 0, 0, 0];
  for (const game of gameList) {
    const year = Number(game.release_year);
    if (!Number.isFinite(year) || year <= 0) continue;
    if (year < 1990) counts[0] += 1;
    else if (year < 2000) counts[1] += 1;
    else if (year < 2010) counts[2] += 1;
    else if (year < 2020) counts[3] += 1;
    else counts[4] += 1;
  }
  return RELEASE_CHART_KEYS.map((label, i) => ({
    label,
    count: counts[i] ?? 0,
  }));
}

function buildReleaseByYearFromChart(
  releaseChart: number[] | undefined,
): ReleaseByYear[] {
  if (!Array.isArray(releaseChart) || releaseChart.length < 4) return [];
  return RELEASE_CHART_KEYS.map((label, i) => ({
    label,
    count: typeof releaseChart[i] === "number" ? releaseChart[i] : 0,
  }));
}

export function summarizeHltbStats(
  pageProps: HltbUserStatsPageProps | null | undefined,
): HltbStats | null {
  const summary = pageProps?.userStats?.userStatsSummary;
  if (!summary) return null;

  const investedSp = summary.investedSpAll ?? 0;
  const investedCo = summary.investedCoAll ?? 0;
  const investedMp = summary.investedMpAll ?? 0;
  const totalHours = Math.round((investedSp + investedCo + investedMp) / 3600);

  const gamesCompleted = summary.playthroughCount?.totalCompletions ?? 0;
  const gamesPlayed = summary.platformTotal ?? 0;
  const completionRate =
    gamesPlayed > 0 ? Math.round((gamesCompleted / gamesPlayed) * 100) : 0;

  const gameList = pageProps?.userStats?.gameList ?? [];
  const releaseByYearFromGames = buildReleaseByYearFromGames(gameList);
  const releaseByYear = releaseByYearFromGames.some((item) => item.count > 0)
    ? releaseByYearFromGames
    : buildReleaseByYearFromChart(summary.releaseChart);

  const platformsFromProfile =
    pageProps?.userData?.user_platforms?.platform ?? [];
  const platformsFromChart =
    pageProps?.userStats?.chart?.platforms
      ?.map((item) => item.platform?.trim())
      .filter((name): name is string => Boolean(name)) ?? [];
  const platforms = Array.from(
    new Set(
      (platformsFromProfile.length > 0
        ? platformsFromProfile
        : platformsFromChart
      )
        .map((name) => name.trim())
        .filter(Boolean),
    ),
  ).sort((a, b) => a.localeCompare(b));

  return {
    totalHours,
    gamesPlayed,
    gamesCompleted,
    completionRate,
    platforms,
    releaseByYear,
  };
}
