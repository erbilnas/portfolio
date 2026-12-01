import {
  fetchYoutubeMusic,
  youtubeMusicAuthMode,
} from "../utils/youtube-music";

const POLL_MS = 15 * 60 * 1000;

function skipBackgroundPoll(): boolean {
  if (import.meta.prerender) return true;
  const lifecycle = process.env.npm_lifecycle_event ?? "";
  return lifecycle === "build" || lifecycle === "generate";
}

function credentialsConfigured(): boolean {
  try {
    return youtubeMusicAuthMode(useRuntimeConfig().youtubeMusic) !== "unconfigured";
  } catch {
    return false;
  }
}

/**
 * Last-played only holds a short list, so record listens even when nobody
 * has the site open. Overlapping ticks are dropped.
 */
export default defineNitroPlugin((nitroApp) => {
  if (skipBackgroundPoll() || !credentialsConfigured()) return;

  let polling = false;
  const poll = async () => {
    if (polling) return;
    polling = true;
    try {
      await fetchYoutubeMusic();
    } catch (err) {
      console.error("[YouTube Music] Background poll failed:", err);
    } finally {
      polling = false;
    }
  };

  void poll();
  const timer = setInterval(() => {
    void poll();
  }, POLL_MS);
  (timer as { unref?: () => void }).unref?.();

  nitroApp.hooks.hook("close", () => {
    clearInterval(timer);
  });
});
