/** Shared Settings defaults used by reset and the Reset button emphasis. */

export const SETTINGS_DEFAULTS = {
  cursorDisabled: false,
  theme: "system",
  fontSize: "default",
  fontFamily: "sans",
  highContrast: false,
  languageSwitchToastEnabled: true,
  newYearThemeOverride: "auto",
  uiSounds: false,
  retroCrtEnabled: false,
  liveSkyEnabled: true,
  locale: "en",
} as const;

export type SettingsDefaultsSnapshot = {
  cursorDisabled: boolean;
  theme: string;
  reducedMotion: boolean;
  fontSize: string;
  fontFamily: string;
  highContrast: boolean;
  languageSwitchToastEnabled: boolean;
  newYearThemeOverride: string;
  uiSounds: boolean;
  retroCrtEnabled: boolean;
  liveSkyEnabled: boolean;
  locale: string;
};

export function isSettingsAtDefaults(
  state: SettingsDefaultsSnapshot,
  reducedMotionDefault: boolean,
): boolean {
  return (
    state.cursorDisabled === SETTINGS_DEFAULTS.cursorDisabled &&
    state.theme === SETTINGS_DEFAULTS.theme &&
    state.reducedMotion === reducedMotionDefault &&
    state.fontSize === SETTINGS_DEFAULTS.fontSize &&
    state.fontFamily === SETTINGS_DEFAULTS.fontFamily &&
    state.highContrast === SETTINGS_DEFAULTS.highContrast &&
    state.languageSwitchToastEnabled ===
      SETTINGS_DEFAULTS.languageSwitchToastEnabled &&
    state.newYearThemeOverride === SETTINGS_DEFAULTS.newYearThemeOverride &&
    state.uiSounds === SETTINGS_DEFAULTS.uiSounds &&
    state.retroCrtEnabled === SETTINGS_DEFAULTS.retroCrtEnabled &&
    state.liveSkyEnabled === SETTINGS_DEFAULTS.liveSkyEnabled &&
    state.locale === SETTINGS_DEFAULTS.locale
  );
}
