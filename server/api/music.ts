import type { MusicPlayerData, MusicSource } from "~/types/current-vibes";

function hasTrack(player: { name?: string } | null | undefined) {
  return Boolean(player?.name?.trim());
}

function withSource(
  player: Omit<MusicPlayerData, "source">,
  source: MusicSource,
): MusicPlayerData {
  return { ...player, source };
}

async function buildMusicPlayer(
  preferred: MusicSource,
): Promise<MusicPlayerData> {
  const fallback: MusicSource =
    preferred === "youtube_music" ? "spotify" : "youtube_music";

  const [ytm, spotify] = await Promise.all([
    fetchYoutubeMusic().catch((err) => {
      console.error("[Music] YouTube Music fetch failed:", err);
      return null;
    }),
    fetchSpotifyMusic().catch((err) => {
      console.error("[Music] Spotify fetch failed:", err);
      return null;
    }),
  ]);

  const bySource: Record<MusicSource, MusicPlayerData | null> = {
    youtube_music: ytm
        ? withSource(
          {
            name: ytm.name,
            artist: ytm.artist,
            album: ytm.album,
            is_playing: false,
            // Prefer YTM history charts; fall back to Spotify tops if history is thin.
            stats: ytm.stats ?? spotify?.stats,
            ...(ytm.url ? { url: ytm.url } : {}),
            ...(ytm.recentTracks?.length
              ? { recentTracks: ytm.recentTracks }
              : {}),
            ...(ytm.likedSongsCount !== undefined
              ? { likedSongsCount: ytm.likedSongsCount }
              : {}),
            ...(ytm.onRepeat?.length ? { onRepeat: ytm.onRepeat } : {}),
            ...(ytm.trackedPlaysCount !== undefined
              ? { trackedPlaysCount: ytm.trackedPlaysCount }
              : {}),
          },
          "youtube_music",
        )
      : null,
    spotify: spotify
      ? withSource(
          {
            name: spotify.name,
            artist: spotify.artist,
            album: spotify.album,
            is_playing: spotify.is_playing,
            stats: spotify.stats ?? ytm?.stats,
          },
          "spotify",
        )
      : null,
  };

  if (hasTrack(bySource[preferred])) {
    return bySource[preferred]!;
  }
  if (hasTrack(bySource[fallback])) {
    return bySource[fallback]!;
  }

  // Prefer empty preferred-shaped payload (with stats if Spotify answered).
  if (bySource[preferred]) return bySource[preferred]!;
  if (bySource[fallback]) return bySource[fallback]!;

  return withSource(
    {
      name: "",
      artist: "",
      album: { name: "", image: "" },
      is_playing: false,
    },
    preferred,
  );
}

export default defineCachedEventHandler(
  async (event) => {
    try {
      const preferred = await getMusicPreferredSource();
      const player = await buildMusicPlayer(preferred);

      return {
        is_playing: player.is_playing,
        preferredSource: preferred,
        player,
      };
    } catch (error) {
      console.error("[Music] Orchestrator error:", error);
      setResponseStatus(event, 500);

      return {
        status: 500,
        message: "Music service is not available at this time",
      };
    }
  },
  {
    maxAge: 60,
    swr: true,
    name: "api-music",
    getKey: async () => {
      const preferred = await getMusicPreferredSource();
      return `music-${preferred}`;
    },
  },
);
