import { hltbFetch } from "~/server/utils/hltb-client";
import { toProxiedHltbCoverPath } from "~/utils/hltb-cover";
import {
  COMPLETED_GAMES_LIST_LIMIT,
  DEFAULT_HLTB_USER_ID,
  HLTB_ORIGIN,
  type HltbUserStatsPageProps,
  buildGamesListBody,
  discoverGamesListPath,
  gamesListCandidates,
  hltbCompletionDate,
  hltbGameUrl,
  hltbNonJsonMessage,
  isJsonContentType,
  parseBuildId,
  parseHltbTimestamp,
  selectLastCompletedGame,
  summarizeHltbStats,
  toGamesListUrl,
} from "~/server/utils/hltb";

type GameStatus = "playing" | "completed";
type GameSortBy = "date_complete" | "date_updated" | "alpha";
interface GameResponse {
  data: {
    gamesList: GameItem[];
  };
}

interface GameItem {
  game_id: number;
  custom_title: string;
  platform: string;
  invested_pro: number;
  play_storefront: string;
  date_complete?: string | null;
  date_updated?: string | null;
  game_image?: string | null;
}

interface GameDetails {
  title: string;
  platform: string;
  image: string;
  storefront: string;
  description: string;
  genres?: string[];
  progress?: string;
  status?: GameStatus;
  completion_time?: number;
  gameId?: number;
  url?: string;
  completedDate?: string;
}

interface GameRequestParams {
  status: GameStatus;
  sortBy: GameSortBy;
  limit?: number;
}

const { howlongtobeat } = useRuntimeConfig();

const headers = {
  "Content-Type": "application/json",
  "User-Agent":
    "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/151.0.0.0 Safari/537.36",
  Accept: "*/*",
  "Accept-Language": "en-US,en;q=0.9,tr;q=0.8",
  Origin: "https://howlongtobeat.com",
  Referer: "https://howlongtobeat.com/",
  "x-nextjs-data": "1",
} as const;

interface HltbUserStatsNextData {
  pageProps?: HltbUserStatsPageProps;
}

const FALLBACK_HLTB_BUILD_ID = "4crXj-7dC8uKpmhzQ0Ojf";

let discoveredGamesListUrl: string | null = null;
let discoveredGamesListAt = 0;
const GAMES_LIST_DISCOVERY_TTL_MS = 60 * 60 * 1000;

const discoverGamesListUrl = async (userId: number): Promise<string | null> => {
  if (
    discoveredGamesListUrl &&
    Date.now() - discoveredGamesListAt < GAMES_LIST_DISCOVERY_TTL_MS
  ) {
    return discoveredGamesListUrl;
  }

  try {
    const buildId = (await getBuildId()) || FALLBACK_HLTB_BUILD_ID;
    const response = await hltbFetch(
      `${HLTB_ORIGIN}/_next/static/${buildId}/_buildManifest.js`,
      { headers: { Accept: "*/*", Referer: `${HLTB_ORIGIN}/` } },
    );
    const source = await response.text();
    if (source.trimStart().startsWith("<")) {
      console.error(
        hltbNonJsonMessage(response.status, response.headers.get("content-type")),
      );
      return null;
    }
    const path = discoverGamesListPath(source);
    if (!path) return null;
    discoveredGamesListUrl = toGamesListUrl(path, userId);
    discoveredGamesListAt = Date.now();
    return discoveredGamesListUrl;
  } catch (error) {
    console.warn("HLTB games endpoint discovery failed:", error);
    return null;
  }
};

const coverFromListImage = (gameImage: string | null | undefined): string => {
  const filename = gameImage?.trim();
  if (!filename) return "";
  const absolute = filename.startsWith("http")
    ? filename
    : `${HLTB_ORIGIN}/games/${filename.replace(/^\/+/, "")}`;
  return toProxiedHltbCoverPath(absolute);
};

const fetchGames = async ({
  status,
  sortBy,
  limit = 1,
}: GameRequestParams): Promise<GameResponse> => {
  const configured = (howlongtobeat as { api?: string }).api;
  const body = JSON.stringify(
    buildGamesListBody(DEFAULT_HLTB_USER_ID, status, sortBy, limit),
  );
  const init: RequestInit = {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Accept: "*/*",
      "Accept-Language": headers["Accept-Language"],
      Origin: HLTB_ORIGIN,
      Referer: `${HLTB_ORIGIN}/`,
    },
    body,
  };

  const attempt = async (url: string): Promise<GameResponse | null> => {
    const response = await hltbFetch(url, init);
    const contentType = response.headers.get("content-type");
    if (response.ok && isJsonContentType(contentType)) {
      return (await response.json()) as GameResponse;
    }
    if (!isJsonContentType(contentType)) {
      console.error(hltbNonJsonMessage(response.status, contentType));
      return null;
    }
    throw new Error(`HTTP error! Status: ${response.status}`);
  };

  try {
    const primary = gamesListCandidates(configured, null);
    for (const url of primary) {
      const data = await attempt(url);
      if (data) return data;
    }

    const discovered = await discoverGamesListUrl(DEFAULT_HLTB_USER_ID);
    if (discovered && !primary.includes(discovered)) {
      const data = await attempt(discovered);
      if (data) return data;
    }

    throw new Error(hltbNonJsonMessage(0, null));
  } catch (error) {
    console.error("Error fetching games:", error);
    throw error;
  }
};

const getBuildId = async (): Promise<string | null> => {
  try {
    const response = await hltbFetch(`${HLTB_ORIGIN}/`, {
      headers: { Accept: "text/html", Referer: `${HLTB_ORIGIN}/` },
    });
    if (!response.ok) return null;
    return parseBuildId(await response.text());
  } catch (error) {
    console.warn("Failed to fetch build ID:", error);
    return null;
  }
};

const fetchGameDetailsFromHTML = async (
  gameId: number,
): Promise<{
  imageUrl?: string;
  description?: string;
  genres?: string[];
  gameplayMainExtra?: number;
} | null> => {
  try {
    const url = `https://howlongtobeat.com/game/${gameId}`;

    const response = await hltbFetch(url, {
      headers: {
        Accept: "text/html",
        "Accept-Language": "en-US,en;q=0.9,tr;q=0.8",
        "User-Agent": headers["User-Agent"],
      },
    });

    if (!response.ok) {
      console.warn(
        `HTML fetch returned status ${response.status} for game_id ${gameId}`,
      );
      return null;
    }

    const html = await response.text();

    // Extract __NEXT_DATA__ from HTML
    const nextDataMatch = html.match(
      /<script id="__NEXT_DATA__"[^>]*>(.*?)<\/script>/,
    );
    if (!nextDataMatch) {
      console.warn("Could not find __NEXT_DATA__ in HTML");
      return null;
    }

    const nextData = JSON.parse(nextDataMatch[1]);

    return extractGameData(nextData);
  } catch (error) {
    console.warn(
      `Failed to fetch game details from HTML for game_id ${gameId}:`,
      error,
    );
    if (error instanceof Error) {
      console.warn(`Error message: ${error.message}`);
    }
    return null;
  }
};

const fetchGameDetailsFromAPI = async (
  gameId: number,
): Promise<{
  imageUrl?: string;
  description?: string;
  genres?: string[];
  gameplayMainExtra?: number;
} | null> => {
  try {
    // Try to get build ID dynamically
    let buildId = await getBuildId();
    if (!buildId) {
      buildId = FALLBACK_HLTB_BUILD_ID;
    }

    const url = `https://howlongtobeat.com/_next/data/${buildId}/game/${gameId}.json?gameId=${gameId}`;

    const response = await hltbFetch(url, {
      headers: {
        Accept: "*/*",
        "Accept-Language": "en-US,en;q=0.9,tr;q=0.8",
        "User-Agent": headers["User-Agent"],
        Referer: `https://howlongtobeat.com/game/${gameId}`,
        "x-nextjs-data": "1",
      },
    });

    if (!response.ok) {
      console.warn(
        `API returned status ${response.status} for game_id ${gameId}`,
      );

      // If 404, try with a fresh build ID fetch
      if (response.status === 404) {
        const freshBuildId = await getBuildId();
        if (freshBuildId && freshBuildId !== buildId) {
          const retryUrl = `https://howlongtobeat.com/_next/data/${freshBuildId}/game/${gameId}.json?gameId=${gameId}`;
          const retryResponse = await hltbFetch(retryUrl, {
            headers: {
              Accept: "*/*",
              "Accept-Language": "en-US,en;q=0.9,tr;q=0.8",
              "User-Agent": headers["User-Agent"],
              Referer: `https://howlongtobeat.com/game/${gameId}`,
              "x-nextjs-data": "1",
            },
          });

          if (retryResponse.ok) {
            const retryData = await retryResponse.json();
            return extractGameData(retryData);
          }
        }
      }

      // Fallback to HTML parsing if API fails
      return fetchGameDetailsFromHTML(gameId);
    }

    const data = await response.json();

    return extractGameData(data);
  } catch (error) {
    console.warn(`Failed to fetch game details for game_id ${gameId}:`, error);
    if (error instanceof Error) {
      console.warn(`Error message: ${error.message}`);
    }

    // Fallback to HTML parsing if API fails
    return fetchGameDetailsFromHTML(gameId);
  }
};

const extractGameData = (
  data: any,
): {
  imageUrl?: string;
  description?: string;
  genres?: string[];
  gameplayMainExtra?: number;
} | null => {
  try {
    // Next.js data endpoint typically returns: { pageProps: { ... } }
    // But it might also be nested differently
    let gameData = null;

    if (data?.pageProps) {
      gameData =
        data.pageProps.game || data.pageProps.gameData || data.pageProps;
    } else if (data?.props?.pageProps) {
      gameData =
        data.props.pageProps.game ||
        data.props.pageProps.gameData ||
        data.props.pageProps;
    } else if (data?.game) {
      gameData = data.game;
    } else {
      // Try using the data itself
      gameData = data;
    }

    if (!gameData) {
      console.warn("Could not find game data in response structure");
      return null;
    }

    // If gameData has a 'data' property, the actual game info is likely there
    // This happens when pageProps contains { count, data } structure
    let actualGameData = gameData;
    let parentDataStructure: any = null; // Keep reference to parent for accessing platformData, etc.
    if (gameData.data) {
      // If data is an array, take the first element (should be the game)
      // If data is an object, use it directly
      parentDataStructure = Array.isArray(gameData.data)
        ? gameData.data[0]
        : gameData.data;
      actualGameData = parentDataStructure;

      // The game information is nested inside the 'game' property
      if (actualGameData.game) {
        // If game is an array or has numeric keys, get the first element
        const gameValue = actualGameData.game;

        if (Array.isArray(gameValue)) {
          actualGameData = gameValue[0];
        } else if (typeof gameValue === "object" && gameValue !== null) {
          // Check if it's an object with numeric keys (array-like)
          const keys = Object.keys(gameValue);

          if (keys.length > 0 && /^\d+$/.test(keys[0])) {
            // It's an array-like object, get the first value
            const firstKey = keys[0];
            let extractedValue = gameValue[firstKey];

            // If the extracted value still has numeric keys, go deeper (handle nested numeric keys)
            if (
              typeof extractedValue === "object" &&
              extractedValue !== null &&
              !Array.isArray(extractedValue)
            ) {
              const extractedKeys = Object.keys(extractedValue);
              if (extractedKeys.length > 0 && /^\d+$/.test(extractedKeys[0])) {
                extractedValue = extractedValue[extractedKeys[0]];
              }
            }

            actualGameData = extractedValue;
          } else {
            // It's a regular object
            actualGameData = gameValue;
          }
        } else {
          actualGameData = gameValue;
        }
      }
    }

    // Extract image - HLTB uses 'game_image' field
    // The image might be just a filename, so we need to construct the full URL
    let imageUrl =
      actualGameData.game_image ||
      actualGameData.imageUrl ||
      actualGameData.image ||
      actualGameData.cover ||
      actualGameData.coverUrl ||
      actualGameData.gameImage ||
      actualGameData.boxArt ||
      actualGameData.game_image_url ||
      "";

    // If imageUrl is just a filename (doesn't start with http), construct full URL
    if (imageUrl && !imageUrl.startsWith("http")) {
      // HLTB image URLs - handle different formats
      if (imageUrl.startsWith("/")) {
        // Already has path, just add domain
        imageUrl = `https://howlongtobeat.com${imageUrl}`;
      } else if (imageUrl.includes("_")) {
        // Looks like a game image filename (e.g., "94075_Metroid_Dread.jpg")
        // HLTB stores images at: https://howlongtobeat.com/games/{filename}
        imageUrl = `https://howlongtobeat.com/games/${imageUrl}`;
      } else {
        // Fallback: try games path
        imageUrl = `https://howlongtobeat.com/games/${imageUrl}`;
      }
      // Browser fetches cannot pass the Fastly challenge on this host.
      imageUrl = toProxiedHltbCoverPath(imageUrl);
    } else if (!imageUrl) {
      console.warn("No image URL found in game data");
    } else {
      imageUrl = toProxiedHltbCoverPath(imageUrl);
    }

    // Extract description - HLTB uses 'profile_summary' field
    const description =
      actualGameData.profile_summary ||
      actualGameData.description ||
      actualGameData.summary ||
      actualGameData.gameDescription ||
      actualGameData.desc ||
      actualGameData.game_desc ||
      actualGameData.game_description ||
      "";

    // Extract genres - HLTB uses 'profile_genre' ("Action, Adventure")
    const genreRaw =
      actualGameData.profile_genre ||
      actualGameData.genre ||
      actualGameData.genres ||
      "";
    const genres = String(genreRaw)
      .split(",")
      .map((g: string) => g.trim())
      .filter(Boolean);

    // Extract completion time
    // HLTB stores completion times - need to find the correct field
    // The previous values (33329, 8793) were too large, suggesting wrong field
    let gameplayMainExtra = 0;

    // Check parent structure for platformData which might contain completion times
    if (parentDataStructure?.platformData) {
      const platformData = parentDataStructure.platformData;

      if (Array.isArray(platformData) && platformData.length > 0) {
        // Check the first platform entry
        const firstPlatform = platformData[0];

        // Look for completion time fields in platform data
        // HLTB typically stores times as comp_main, comp_plus, comp_100, etc.
        if (firstPlatform) {
          const timeFields = [
            "comp_main",
            "comp_plus",
            "comp_100",
            "comp_all",
            "comp_main_value",
            "comp_plus_value",
            "time_main",
            "time_plus",
          ];
          for (const field of timeFields) {
            if (
              firstPlatform[field] !== undefined &&
              firstPlatform[field] !== null
            ) {
              if (gameplayMainExtra === 0 || field.includes("main")) {
                // Use comp_main as primary
                gameplayMainExtra = firstPlatform[field];
              }
            }
          }

          // If still 0, try to find any field that looks like a time value
          if (gameplayMainExtra === 0) {
            for (const key in firstPlatform) {
              const value = firstPlatform[key];
              if (
                typeof value === "number" &&
                value > 0 &&
                value < 1000 &&
                (key.includes("comp") ||
                  key.includes("time") ||
                  key.includes("main"))
              ) {
                gameplayMainExtra = value;
                break;
              }
            }
          }
        }
      } else if (typeof platformData === "object" && platformData !== null) {
        const platformKeys = Object.keys(platformData);

        // Check if platformData has completion time fields directly
        const timeFields = [
          "comp_main",
          "comp_plus",
          "comp_100",
          "comp_all",
          "comp_main_value",
          "comp_plus_value",
          "time_main",
          "time_plus",
        ];
        for (const field of timeFields) {
          if (
            platformData[field] !== undefined &&
            platformData[field] !== null
          ) {
            if (gameplayMainExtra === 0 || field.includes("main")) {
              gameplayMainExtra = platformData[field];
            }
          }
        }

        // Check if platformData has nested structures
        for (const key of platformKeys.slice(0, 5)) {
          const value = platformData[key];
          if (
            typeof value === "object" &&
            value !== null &&
            !Array.isArray(value)
          ) {
            // Check nested object for time fields
            for (const timeField of ["comp_main", "comp_plus", "time_main"]) {
              if (value[timeField] !== undefined && value[timeField] !== null) {
                if (gameplayMainExtra === 0 || timeField.includes("main")) {
                  gameplayMainExtra = value[timeField];
                }
              }
            }
          }
        }
      }
    }

    return {
      imageUrl,
      description,
      genres,
      gameplayMainExtra:
        typeof gameplayMainExtra === "number" ? gameplayMainExtra : 0,
    };
  } catch (error) {
    console.warn("Failed to extract game data:", error);
    if (error instanceof Error) {
      console.warn("Extraction error:", error.message, error.stack);
    }
    return null;
  }
};

const getGameDetails = async (
  item: GameItem,
  status: GameStatus,
): Promise<GameDetails> => {
  try {
    const {
      game_id,
      custom_title,
      platform,
      play_storefront,
      date_complete,
      game_image,
    } = item;

    const gameDetails = await fetchGameDetailsFromAPI(game_id);

    const progress =
      "invested_pro" in item
        ? (item.invested_pro / 3600).toFixed(1)
        : undefined;

    const completedDate = hltbCompletionDate(date_complete) ?? undefined;
    const url = hltbGameUrl(game_id) ?? undefined;

    // Return game details with fallback values if API call failed
    const result = {
      title: custom_title,
      storefront: play_storefront,
      image: gameDetails?.imageUrl || coverFromListImage(game_image),
      platform,
      description: gameDetails?.description || "No description available",
      genres: gameDetails?.genres ?? [],
      progress,
      status,
      completion_time: gameDetails?.gameplayMainExtra || 0,
      gameId: game_id,
      url,
      completedDate,
    };

    return result;
  } catch (error) {
    console.error("Error getting game details:", error);
    throw error;
  }
};

const getCurrentlyPlayingGame = async (): Promise<GameDetails | null> => {
  try {
    const { data } = await fetchGames({
      status: "playing",
      sortBy: "date_updated",
    });

    if (!data?.gamesList?.length) {
      return null;
    }

    return getGameDetails(data.gamesList[0], "playing");
  } catch (error) {
    console.error("Error getting currently playing game:", error);
    return null;
  }
};

const getLastCompletedGame = async (): Promise<GameDetails | null> => {
  try {
    const completed = await fetchGames({
      status: "completed",
      sortBy: "date_complete",
      limit: COMPLETED_GAMES_LIST_LIMIT,
    });

    let selected = selectLastCompletedGame(completed.data?.gamesList);
    const hasCompletionDate = Boolean(
      selected && parseHltbTimestamp(selected.date_complete) !== null,
    );

    // date_complete sort can hide undated rows. If this page has none, pick
    // the latest updated completed game instead.
    if (!hasCompletionDate) {
      const updated = await fetchGames({
        status: "completed",
        sortBy: "date_updated",
        limit: COMPLETED_GAMES_LIST_LIMIT,
      });
      selected = selectLastCompletedGame(updated.data?.gamesList) ?? selected;
    }

    if (!selected) {
      return null;
    }

    return getGameDetails(selected, "completed");
  } catch (error) {
    console.error("Error getting last completed game:", error);
    return null;
  }
};

const resolveHltbUsername = (): string => {
  const config = howlongtobeat as { username?: string };
  return config.username?.trim() || "mentalmynx";
};

const fetchUserStatsPageProps = async (
  username: string,
): Promise<HltbUserStatsPageProps | null> => {
  const nextHeaders = {
    Accept: "*/*",
    "Accept-Language": headers["Accept-Language"],
    "User-Agent": headers["User-Agent"],
    Referer: `https://howlongtobeat.com/user/${username}`,
    "x-nextjs-data": "1",
  } as const;

  const tryNextData = async (buildId: string) => {
    const url = `https://howlongtobeat.com/_next/data/${buildId}/user/${encodeURIComponent(username)}/stats.json?userName=${encodeURIComponent(username)}`;
    const response = await hltbFetch(url, { headers: nextHeaders });
    const contentType = response.headers.get("content-type");
    if (!response.ok || !isJsonContentType(contentType)) {
      if (!isJsonContentType(contentType)) {
        console.error(hltbNonJsonMessage(response.status, contentType));
      }
      return { ok: false as const, status: response.status };
    }
    const data = (await response.json()) as HltbUserStatsNextData;
    return { ok: true as const, pageProps: data.pageProps ?? null };
  };

  let buildId = (await getBuildId()) || FALLBACK_HLTB_BUILD_ID;
  let result = await tryNextData(buildId);

  if (!result.ok && result.status === 404) {
    const freshBuildId = await getBuildId();
    if (freshBuildId && freshBuildId !== buildId) {
      result = await tryNextData(freshBuildId);
    }
  }

  if (result.ok && result.pageProps?.userStats) {
    return result.pageProps;
  }

  try {
    const htmlRes = await hltbFetch(
      `https://howlongtobeat.com/user/${encodeURIComponent(username)}/stats`,
      {
        headers: {
          Accept: "text/html",
          "Accept-Language": headers["Accept-Language"],
          "User-Agent": headers["User-Agent"],
        },
      },
    );
    if (!htmlRes.ok) return null;
    const html = await htmlRes.text();
    const match = html.match(
      /<script id="__NEXT_DATA__"[^>]*>(.*?)<\/script>/,
    );
    if (!match?.[1]) return null;
    const nextData = JSON.parse(match[1]) as HltbUserStatsNextData;
    return nextData.pageProps ?? null;
  } catch (error) {
    console.warn("Failed to parse HLTB stats HTML:", error);
    return null;
  }
};

const fetchUserStats = async () => {
  try {
    const username = resolveHltbUsername();
    const pageProps = await fetchUserStatsPageProps(username);
    return summarizeHltbStats(pageProps);
  } catch (error) {
    console.error("Error fetching user stats:", error);
    return null;
  }
};

export default defineCachedEventHandler(async (event) => {
  try {
    const results = await Promise.allSettled([
      getCurrentlyPlayingGame(),
      getLastCompletedGame(),
      fetchUserStats(),
    ]);

    const [playingResult, lastCompletedResult, statsResult] = results;

    const response = {
      playing:
        playingResult.status === "fulfilled" ? playingResult.value : null,
      last_completed:
        lastCompletedResult.status === "fulfilled"
          ? lastCompletedResult.value
          : null,
      stats: statsResult.status === "fulfilled" ? statsResult.value : null,
    };

    return response;
  } catch (error) {
    console.error("Error in video games API:", error);
    setResponseStatus(event, 500);
    return {
      status: 500,
      message: "Game data is not available at this time",
    };
  }
}, {
  maxAge: 120,
  swr: true,
  name: "api-video-games",
  getKey: () => "video-games",
});
