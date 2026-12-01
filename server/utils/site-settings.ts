import type { MusicSource } from "~/types/current-vibes";

const STORAGE = "site-settings";
const MUSIC_PREFERRED_KEY = "musicPreferredSource";
const DEFAULT_PREFERRED: MusicSource = "youtube_music";

const storage = () => useStorage(STORAGE);

export function isMusicPreferredSource(value: unknown): value is MusicSource {
  return value === "youtube_music" || value === "spotify";
}

export async function getMusicPreferredSource(): Promise<MusicSource> {
  const value = await storage().getItem<string>(MUSIC_PREFERRED_KEY);
  return isMusicPreferredSource(value) ? value : DEFAULT_PREFERRED;
}

export async function setMusicPreferredSource(
  source: MusicSource,
): Promise<MusicSource> {
  await storage().setItem(MUSIC_PREFERRED_KEY, source);
  return source;
}
