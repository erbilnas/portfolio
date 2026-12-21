import type {
  GameDetails,
  GoodreadsBook,
  MusicPlayer,
  TraktWatchedDetail,
} from "~/types/current-vibes";
import { getPayloadCachedData } from "~/utils/payload-cached-data";
import { proxiedMediaUrl } from "~/utils/proxied-media-url";

export type NavbarVibesKind = "music" | "game" | "trakt" | "reading";

export interface NavbarVibesPreview {
  kind: NavbarVibesKind;
  category: string;
  title: string;
  image?: string;
  isLive: boolean;
}

export const useNavbarVibesPreview = () => {
  const { t } = useI18n();

  const { data: musicData } = useFetch<MusicPlayer>("/api/music", {
    key: "vibes-music",
    lazy: true,
    server: false,
    getCachedData: getPayloadCachedData,
  });
  const { data: gameData } = useFetch<
    GameDetails | { status: number; message: string }
  >("/api/video-games", {
    key: "vibes-video-games",
    lazy: true,
    server: false,
    getCachedData: getPayloadCachedData,
  });
  const { data: readingData } = useFetch<
    GoodreadsBook | { status: number; message: string } | null
  >("/api/goodreads", {
    key: "vibes-goodreads",
    lazy: true,
    server: false,
    getCachedData: getPayloadCachedData,
  });
  const { data: traktData } = useFetch<TraktWatchedDetail | null>(
    "/api/trakt/history",
    {
      key: "vibes-trakt-history",
      lazy: true,
      server: false,
      getCachedData: getPayloadCachedData,
    },
  );

  // Shared keys with Current Vibes mean Nuxt 4 can hydrate this preview from
  // the page payload even though these fetches are `server: false`. Keep the
  // first client render empty so it matches SSR, then reveal the mark.
  const previewReady = ref(false);
  onMounted(() => {
    previewReady.value = true;
  });

  const preview = computed<NavbarVibesPreview | null>(() => {
    if (!previewReady.value) return null;

    const player = musicData.value?.player;
    if (player?.name && player?.artist && player.is_playing) {
      return {
        kind: "music",
        category: t("currentVibes.cards.music.listeningTo"),
        title: `${player.name} · ${player.artist}`,
        image: proxiedMediaUrl(player.album?.image || "") || undefined,
        isLive: true,
      };
    }

    const games =
      gameData.value && !("status" in gameData.value)
        ? (gameData.value as GameDetails)
        : null;
    if (games?.playing?.title) {
      return {
        kind: "game",
        category: t("currentVibes.cards.game.currentlyPlaying"),
        title: games.playing.title,
        image: proxiedMediaUrl(games.playing.image || "") || undefined,
        isLive: true,
      };
    }

    const reading =
      readingData.value &&
      typeof readingData.value === "object" &&
      "title" in readingData.value &&
      !("message" in readingData.value)
        ? (readingData.value as GoodreadsBook)
        : null;
    if (reading?.status === "reading" && reading.title) {
      return {
        kind: "reading",
        category: t("currentVibes.cards.reading.currentlyReading"),
        title: reading.author
          ? `${reading.title} · ${reading.author}`
          : reading.title,
        image: proxiedMediaUrl(reading.image || "") || undefined,
        isLive: false,
      };
    }

    if (traktData.value?.title) {
      return {
        kind: "trakt",
        category: t("currentVibes.cards.trakt.lastWatched"),
        title: traktData.value.title,
        image: proxiedMediaUrl(traktData.value.image || "") || undefined,
        isLive: false,
      };
    }

    if (player?.name && player?.artist) {
      return {
        kind: "music",
        category: t("currentVibes.cards.music.lastPlayed"),
        title: `${player.name} · ${player.artist}`,
        image: proxiedMediaUrl(player.album?.image || "") || undefined,
        isLive: false,
      };
    }

    if (games?.last_completed?.title) {
      return {
        kind: "game",
        category: t("currentVibes.cards.game.recentlyCompleted"),
        title: games.last_completed.title,
        image: proxiedMediaUrl(games.last_completed.image || "") || undefined,
        isLive: false,
      };
    }

    return null;
  });

  return { preview };
};
