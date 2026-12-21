import { describe, expect, test } from "bun:test";
import {
  SETTINGS_DEFAULTS,
  isSettingsAtDefaults,
  type SettingsDefaultsSnapshot,
} from "./settings-defaults";

const atDefaults = (
  overrides: Partial<SettingsDefaultsSnapshot> = {},
): SettingsDefaultsSnapshot => ({
  cursorDisabled: SETTINGS_DEFAULTS.cursorDisabled,
  theme: SETTINGS_DEFAULTS.theme,
  reducedMotion: false,
  fontSize: SETTINGS_DEFAULTS.fontSize,
  fontFamily: SETTINGS_DEFAULTS.fontFamily,
  highContrast: SETTINGS_DEFAULTS.highContrast,
  languageSwitchToastEnabled: SETTINGS_DEFAULTS.languageSwitchToastEnabled,
  newYearThemeOverride: SETTINGS_DEFAULTS.newYearThemeOverride,
  uiSounds: SETTINGS_DEFAULTS.uiSounds,
  retroCrtEnabled: SETTINGS_DEFAULTS.retroCrtEnabled,
  liveSkyEnabled: SETTINGS_DEFAULTS.liveSkyEnabled,
  locale: SETTINGS_DEFAULTS.locale,
  ...overrides,
});

describe("isSettingsAtDefaults", () => {
  test("accepts the reset snapshot, including OS reduced motion", () => {
    expect(isSettingsAtDefaults(atDefaults(), false)).toBe(true);
    expect(
      isSettingsAtDefaults(atDefaults({ reducedMotion: true }), true),
    ).toBe(true);
  });

  test("rejects a changed preference", () => {
    expect(isSettingsAtDefaults(atDefaults({ theme: "dark" }), false)).toBe(
      false,
    );
    expect(isSettingsAtDefaults(atDefaults({ locale: "tr" }), false)).toBe(
      false,
    );
    expect(
      isSettingsAtDefaults(atDefaults({ liveSkyEnabled: false }), false),
    ).toBe(false);
  });
});
