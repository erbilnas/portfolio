import type {
  GameDetails,
  GitHubStats,
  GoodreadsBook,
  MusicPlayer,
  TraktWatchedDetail,
} from "~/types/current-vibes";
import type { TerminalVibesSnapshot } from "~/utils/terminal";
import { getPayloadCachedData } from "~/utils/payload-cached-data";

export const useTerminalVibes = () => {
  const { t } = useI18n();

  const { data: musicData, pending: musicPending } = useFetch<MusicPlayer>(
    "/api/music",
    { key: "vibes-music", lazy: true, server: false, getCachedData: getPayloadCachedData },
  );
  const { data: gameData, pending: gamePending } = useFetch<
    GameDetails | { status: number; message: string }
  >("/api/video-games", {
    key: "vibes-video-games",
    lazy: true,
    server: false,
    getCachedData: getPayloadCachedData,
  });
  const { data: readingData, pending: readingPending } = useFetch<
    GoodreadsBook | { status: number; message: string } | null
  >("/api/goodreads", {
    key: "vibes-goodreads",
    lazy: true,
    server: false,
    getCachedData: getPayloadCachedData,
  });
  const { data: traktData, pending: traktPending } = useFetch<
    TraktWatchedDetail | null
  >("/api/trakt/history", {
    key: "vibes-trakt-history",
    lazy: true,
    server: false,
    getCachedData: getPayloadCachedData,
  });
  const { data: githubData, pending: githubPending } = useFetch<
    GitHubStats | { status: number; message: string }
  >("/api/github", {
    key: "vibes-github",
    lazy: true,
    server: false,
    getCachedData: getPayloadCachedData,
  });

  const pending = computed(
    () =>
      musicPending.value ||
      gamePending.value ||
      readingPending.value ||
      traktPending.value ||
      githubPending.value,
  );

  const snapshot = computed<TerminalVibesSnapshot>(() => {
    const vibes: TerminalVibesSnapshot = {};

    const github =
      githubData.value && !("status" in githubData.value)
        ? (githubData.value as GitHubStats)
        : null;
    if (github) {
      vibes.coding = `${github.username} · ${github.totalContributions} ${t("currentVibes.cards.github.contributions")}`;
    }

    const player = musicData.value?.player;
    if (player?.name && player?.artist) {
      const state = player.is_playing
        ? t("currentVibes.cards.music.listeningTo")
        : t("currentVibes.cards.music.lastPlayed");
      vibes.music = `${state} · ${player.name} · ${player.artist}`;
    }

    const games =
      gameData.value && !("status" in gameData.value)
        ? (gameData.value as GameDetails)
        : null;
    if (games?.playing?.title) {
      vibes.gaming = `${t("currentVibes.cards.game.currentlyPlaying")} · ${games.playing.title}`;
    } else if (games?.last_completed?.title) {
      vibes.gaming = `${t("currentVibes.cards.game.recentlyCompleted")} · ${games.last_completed.title}`;
    }

    const reading =
      readingData.value &&
      typeof readingData.value === "object" &&
      "title" in readingData.value &&
      !("message" in readingData.value)
        ? (readingData.value as GoodreadsBook)
        : null;
    if (reading?.title) {
      const status =
        reading.status === "reading"
          ? t("currentVibes.cards.reading.currentlyReading")
          : t("currentVibes.cards.reading.finished");
      vibes.reading = reading.author
        ? `${status} · ${reading.title} · ${reading.author}`
        : `${status} · ${reading.title}`;
    }

    if (traktData.value?.title) {
      vibes.watching = `${t("currentVibes.cards.trakt.lastWatched")} · ${traktData.value.title}`;
    }

    return vibes;
  });

  return {
    pending,
    snapshot,
  };
};
