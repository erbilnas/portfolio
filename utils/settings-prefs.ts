/** Client preference helpers. Safe to call during SSR (no window access). */

export const UI_SOUNDS_STORAGE_KEY = "settings-ui-sounds";
export const DEFAULT_UI_SOUNDS = false;

export const RETRO_CRT_UNLOCKED_STORAGE_KEY = "settings-retro-crt-unlocked";
export const RETRO_CRT_ENABLED_STORAGE_KEY = "settings-retro-crt";
export const DEFAULT_RETRO_CRT_UNLOCKED = false;
export const DEFAULT_RETRO_CRT_ENABLED = false;

export const TERMINAL_QUEST_STORAGE_KEY = "terminal-quest";

export type PrefStorage = {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
};

export function parseBooleanPref(value: unknown, fallback: boolean): boolean {
  return typeof value === "boolean" ? value : fallback;
}

export function readBooleanPref(
  storage: PrefStorage | null | undefined,
  key: string,
  fallback: boolean,
): boolean {
  if (!storage) return fallback;
  try {
    const raw = storage.getItem(key);
    if (raw === null) return fallback;
    return parseBooleanPref(JSON.parse(raw), fallback);
  } catch {
    return fallback;
  }
}

export function writeBooleanPref(
  storage: PrefStorage | null | undefined,
  key: string,
  value: boolean,
): void {
  if (!storage) return;
  try {
    storage.setItem(key, JSON.stringify(value));
  } catch {
    // Ignore quota / private-mode write failures.
  }
}

export function readJsonPref<T>(
  storage: PrefStorage | null | undefined,
  key: string,
  parse: (value: unknown) => T,
  fallback: T,
): T {
  if (!storage) return fallback;
  try {
    const raw = storage.getItem(key);
    if (raw === null) return fallback;
    return parse(JSON.parse(raw));
  } catch {
    return fallback;
  }
}

export function writeJsonPref(
  storage: PrefStorage | null | undefined,
  key: string,
  value: unknown,
): void {
  if (!storage) return;
  try {
    storage.setItem(key, JSON.stringify(value));
  } catch {
    // Ignore quota / private-mode write failures.
  }
}

export function getClientStorage(): PrefStorage | null {
  if (typeof window === "undefined" || !window.localStorage) return null;
  return window.localStorage;
}

/** Defaults restored by Settings → Reset. Unlock flags stay out of this map. */
export function resetPreferenceDefaults(): {
  uiSounds: boolean;
  retroCrtEnabled: boolean;
} {
  return {
    uiSounds: DEFAULT_UI_SOUNDS,
    retroCrtEnabled: DEFAULT_RETRO_CRT_ENABLED,
  };
}
