import { describe, expect, test } from "bun:test";
import {
  DEFAULT_RETRO_CRT_ENABLED,
  DEFAULT_UI_SOUNDS,
  RETRO_CRT_ENABLED_STORAGE_KEY,
  RETRO_CRT_UNLOCKED_STORAGE_KEY,
  UI_SOUNDS_STORAGE_KEY,
  parseBooleanPref,
  readBooleanPref,
  resetPreferenceDefaults,
  writeBooleanPref,
  type PrefStorage,
} from "./settings-prefs";

function memoryStorage(initial: Record<string, string> = {}): PrefStorage {
  const data = { ...initial };
  return {
    getItem: (key) => (key in data ? data[key] : null),
    setItem: (key, value) => {
      data[key] = value;
    },
  };
}

describe("parseBooleanPref", () => {
  test("accepts booleans and falls back otherwise", () => {
    expect(parseBooleanPref(true, false)).toBe(true);
    expect(parseBooleanPref(false, true)).toBe(false);
    expect(parseBooleanPref("true", false)).toBe(false);
    expect(parseBooleanPref(1, false)).toBe(false);
  });
});

describe("settings persistence", () => {
  test("defaults UI sounds to off when nothing is stored", () => {
    expect(DEFAULT_UI_SOUNDS).toBe(false);
    expect(readBooleanPref(memoryStorage(), UI_SOUNDS_STORAGE_KEY, false)).toBe(
      false,
    );
  });

  test("round-trips the UI sounds preference", () => {
    const storage = memoryStorage();
    writeBooleanPref(storage, UI_SOUNDS_STORAGE_KEY, true);
    expect(readBooleanPref(storage, UI_SOUNDS_STORAGE_KEY, false)).toBe(true);
    writeBooleanPref(storage, UI_SOUNDS_STORAGE_KEY, false);
    expect(readBooleanPref(storage, UI_SOUNDS_STORAGE_KEY, true)).toBe(false);
  });

  test("ignores corrupt stored values", () => {
    const storage = memoryStorage({
      [UI_SOUNDS_STORAGE_KEY]: "{not-json",
    });
    expect(readBooleanPref(storage, UI_SOUNDS_STORAGE_KEY, false)).toBe(false);
  });

  test("persists retro CRT unlock separately from the enabled toggle", () => {
    const storage = memoryStorage();
    writeBooleanPref(storage, RETRO_CRT_UNLOCKED_STORAGE_KEY, true);
    writeBooleanPref(storage, RETRO_CRT_ENABLED_STORAGE_KEY, true);
    expect(
      readBooleanPref(storage, RETRO_CRT_UNLOCKED_STORAGE_KEY, false),
    ).toBe(true);
    expect(readBooleanPref(storage, RETRO_CRT_ENABLED_STORAGE_KEY, false)).toBe(
      true,
    );
  });

  test("reset defaults turn sounds and the CRT theme off", () => {
    expect(resetPreferenceDefaults()).toEqual({
      uiSounds: false,
      retroCrtEnabled: DEFAULT_RETRO_CRT_ENABLED,
    });
  });

  test("returns the fallback when storage is missing", () => {
    expect(readBooleanPref(null, UI_SOUNDS_STORAGE_KEY, false)).toBe(false);
  });
});
