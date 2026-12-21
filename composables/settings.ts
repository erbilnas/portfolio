import { useColorMode } from "#imports";
import { ref, watch, computed } from "vue";
import type { Locale } from "~/types/i18n";
import { LIVE_SKY_STORAGE_KEY } from "~/utils/atmosphere";
import {
  NEW_YEAR_THEME_STORAGE_KEY,
  parseNewYearThemeOverride,
  resolveNewYearTheme,
  type NewYearThemeOverride,
} from "~/utils/new-year-theme";
import {
  DEFAULT_RETRO_CRT_ENABLED,
  DEFAULT_RETRO_CRT_UNLOCKED,
  DEFAULT_UI_SOUNDS,
  RETRO_CRT_ENABLED_STORAGE_KEY,
  RETRO_CRT_UNLOCKED_STORAGE_KEY,
  UI_SOUNDS_STORAGE_KEY,
  getClientStorage,
  readBooleanPref,
  resetPreferenceDefaults,
  writeBooleanPref,
} from "~/utils/settings-prefs";
import { SETTINGS_DEFAULTS } from "~/utils/settings-defaults";
import {
  loadQuestState,
  saveQuestState,
  type TerminalQuestState,
} from "~/utils/terminal-quest";

export type FontSize = "default" | "large" | "xlarge";
export type FontFamily = "sans" | "serif" | "mono";

const DEFAULT_THEME = SETTINGS_DEFAULTS.theme;
const DEFAULT_CURSOR_DISABLED = SETTINGS_DEFAULTS.cursorDisabled;
const DEFAULT_LANGUAGE: Locale = SETTINGS_DEFAULTS.locale;
const DEFAULT_FONT_SIZE: FontSize = SETTINGS_DEFAULTS.fontSize;
const DEFAULT_FONT_FAMILY: FontFamily = SETTINGS_DEFAULTS.fontFamily;
const DEFAULT_REDUCED_MOTION = false;
const DEFAULT_HIGH_CONTRAST = SETTINGS_DEFAULTS.highContrast;
const DEFAULT_LANGUAGE_SWITCH_TOAST_ENABLED =
  SETTINGS_DEFAULTS.languageSwitchToastEnabled;
const DEFAULT_NEW_YEAR_THEME: NewYearThemeOverride =
  SETTINGS_DEFAULTS.newYearThemeOverride;
const DEFAULT_LIVE_SKY = SETTINGS_DEFAULTS.liveSkyEnabled;

function getPrefersReducedMotion(): boolean {
  if (process.client && typeof window !== "undefined" && window.matchMedia) {
    return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  }
  return false;
}

// Helper to set cookie (works on client side)
function setCookie(key: string, value: string, maxAge: number = 31536000) {
  if (process.client && typeof document !== "undefined") {
    document.cookie = `${key}=${encodeURIComponent(value)}; path=/; max-age=${maxAge}; SameSite=Lax`;
  }
}

// Helper to get cookie (works on client side)
function getCookie(key: string): string | null {
  if (process.client && typeof document !== "undefined") {
    const cookies = document.cookie.split(";").reduce((acc, cookie) => {
      const [k, v] = cookie.trim().split("=");
      acc[k] = decodeURIComponent(v);
      return acc;
    }, {} as Record<string, string>);
    return cookies[key] || null;
  }
  return null;
}

// Simple localStorage implementation to avoid VueUse import on server.
// Reads stay deferred until after hydration so SSR markup and the first
// client render both use the same defaults.
function useLocalStorage<T>(
  key: string,
  defaultValue: T,
  hydrators: Array<() => void>,
) {
  const storedValue = ref<T>(defaultValue);
  let hydrated = false;
  let hydrating = false;

  const persist = (newValue: T) => {
    if (!process.client || typeof window === "undefined" || !window.localStorage) {
      return;
    }
    try {
      const stringValue = JSON.stringify(newValue);
      window.localStorage.setItem(key, stringValue);

      // Also sync language preference to cookie for SSR
      if (key === "settings-language") {
        setCookie("settings-language", stringValue);
        // Also set i18n cookie for @nuxtjs/i18n module
        if (typeof newValue === "string") {
          setCookie("i18n_redirected", newValue);
        }
      }
    } catch (error) {
      console.warn(`Error writing localStorage key "${key}":`, error);
    }
  };

  const hydrate = () => {
    if (hydrated) return;
    hydrated = true;
    if (!process.client || typeof window === "undefined" || !window.localStorage) {
      return;
    }

    hydrating = true;
    try {
      // Try to read from cookie first (for language preference)
      if (key === "settings-language") {
        const cookieValue = getCookie("i18n_redirected") || getCookie(key);
        if (cookieValue) {
          try {
            storedValue.value = JSON.parse(cookieValue) as T;
          } catch {
            storedValue.value = cookieValue as T;
          }
        } else {
          // Fallback to localStorage
          const item = window.localStorage.getItem(key);
          if (item !== null) {
            storedValue.value = JSON.parse(item);
          }
        }
      } else if (key === "settings-reduced-motion") {
        const item = window.localStorage.getItem(key);
        if (item !== null) {
          storedValue.value = JSON.parse(item) as T;
        } else {
          storedValue.value = getPrefersReducedMotion() as T;
        }
      } else {
        const item = window.localStorage.getItem(key);
        if (item !== null) {
          storedValue.value = JSON.parse(item);
        }
      }
    } catch (error) {
      console.warn(`Error reading localStorage key "${key}":`, error);
    } finally {
      hydrating = false;
    }
  };

  hydrators.push(hydrate);

  if (process.client && typeof window !== "undefined" && window.localStorage) {
    watch(
      storedValue,
      (newValue) => {
        if (hydrating) return;
        persist(newValue);
      },
      { deep: true, flush: "sync" },
    );
  }

  return storedValue;
}

// Singleton instance to ensure all components share the same state
let settingsInstance: ReturnType<typeof createSettings> | null = null;

function createSettings() {
  const colorMode = useColorMode();
  const prefHydrators: Array<() => void> = [];
  const cursorDisabled = useLocalStorage(
    "settings-cursor-disabled",
    DEFAULT_CURSOR_DISABLED,
    prefHydrators,
  );
  const language = useLocalStorage<Locale>(
    "settings-language",
    DEFAULT_LANGUAGE,
    prefHydrators,
  );
  const reducedMotion = useLocalStorage(
    "settings-reduced-motion",
    DEFAULT_REDUCED_MOTION,
    prefHydrators,
  );
  const fontSize = useLocalStorage<FontSize>(
    "settings-font-size",
    DEFAULT_FONT_SIZE,
    prefHydrators,
  );
  const fontFamily = useLocalStorage<FontFamily>(
    "settings-font-family",
    DEFAULT_FONT_FAMILY,
    prefHydrators,
  );
  const highContrast = useLocalStorage(
    "settings-high-contrast",
    DEFAULT_HIGH_CONTRAST,
    prefHydrators,
  );
  const languageSwitchToastEnabled = useLocalStorage(
    "settings-language-switch-toast-enabled",
    DEFAULT_LANGUAGE_SWITCH_TOAST_ENABLED,
    prefHydrators,
  );
  const hydrateClientPreferences = () => {
    for (const hydrate of prefHydrators) hydrate();
  };
  // Stay on the default until client mount so SSR and hydration match.
  const newYearThemeOverride = ref<NewYearThemeOverride>(DEFAULT_NEW_YEAR_THEME);
  const newYearThemeReady = ref(false);
  const uiSounds = ref(DEFAULT_UI_SOUNDS);
  const uiSoundsReady = ref(false);
  const retroCrtUnlocked = ref(DEFAULT_RETRO_CRT_UNLOCKED);
  const retroCrtEnabled = ref(DEFAULT_RETRO_CRT_ENABLED);
  const retroCrtReady = ref(false);
  const liveSkyPreference = ref(DEFAULT_LIVE_SKY);
  const liveSkyReady = ref(false);

  const toggleCursor = () => {
    hydrateClientPreferences();
    cursorDisabled.value = !cursorDisabled.value;
  };

  const setTheme = (theme: "light" | "dark" | "system") => {
    colorMode.preference = theme;
  };

  const setLanguage = (lang: Locale) => {
    hydrateClientPreferences();
    language.value = lang;
  };

  const toggleReducedMotion = () => {
    hydrateClientPreferences();
    reducedMotion.value = !reducedMotion.value;
  };

  const setFontSize = (size: FontSize) => {
    hydrateClientPreferences();
    fontSize.value = size;
  };

  const setFontFamily = (family: FontFamily) => {
    hydrateClientPreferences();
    fontFamily.value = family;
  };

  const toggleHighContrast = () => {
    hydrateClientPreferences();
    highContrast.value = !highContrast.value;
  };

  const toggleLanguageSwitchToast = () => {
    hydrateClientPreferences();
    languageSwitchToastEnabled.value = !languageSwitchToastEnabled.value;
  };

  const persistBooleanPref = (key: string, value: boolean) => {
    writeBooleanPref(getClientStorage(), key, value);
  };

  const hydrateUiSounds = () => {
    uiSounds.value = readBooleanPref(
      getClientStorage(),
      UI_SOUNDS_STORAGE_KEY,
      DEFAULT_UI_SOUNDS,
    );
    uiSoundsReady.value = true;
  };

  const toggleUiSounds = () => {
    if (!uiSoundsReady.value) hydrateUiSounds();
    uiSounds.value = !uiSounds.value;
    persistBooleanPref(UI_SOUNDS_STORAGE_KEY, uiSounds.value);
  };

  const hydrateRetroCrt = () => {
    const storage = getClientStorage();
    retroCrtUnlocked.value = readBooleanPref(
      storage,
      RETRO_CRT_UNLOCKED_STORAGE_KEY,
      DEFAULT_RETRO_CRT_UNLOCKED,
    );
    retroCrtEnabled.value =
      retroCrtUnlocked.value &&
      readBooleanPref(
        storage,
        RETRO_CRT_ENABLED_STORAGE_KEY,
        DEFAULT_RETRO_CRT_ENABLED,
      );
    retroCrtReady.value = true;
  };

  const persistRetroCrt = () => {
    persistBooleanPref(
      RETRO_CRT_UNLOCKED_STORAGE_KEY,
      retroCrtUnlocked.value,
    );
    persistBooleanPref(RETRO_CRT_ENABLED_STORAGE_KEY, retroCrtEnabled.value);
  };

  const unlockRetroCrt = () => {
    if (!retroCrtReady.value) hydrateRetroCrt();
    retroCrtUnlocked.value = true;
    retroCrtEnabled.value = true;
    persistRetroCrt();
    const storage = getClientStorage();
    const quest = loadQuestState(storage);
    if (quest.stage !== "unlocked") {
      saveQuestState(storage, { stage: "unlocked" } satisfies TerminalQuestState);
    }
  };

  const toggleRetroCrt = () => {
    if (!retroCrtReady.value) hydrateRetroCrt();
    if (!retroCrtUnlocked.value) return;
    retroCrtEnabled.value = !retroCrtEnabled.value;
    persistBooleanPref(RETRO_CRT_ENABLED_STORAGE_KEY, retroCrtEnabled.value);
  };

  const persistLiveSkyPreference = (value: boolean) => {
    if (!process.client || typeof window === "undefined" || !window.localStorage) {
      return;
    }
    try {
      window.localStorage.setItem(LIVE_SKY_STORAGE_KEY, JSON.stringify(value));
    } catch (error) {
      console.warn(
        `Error writing localStorage key "${LIVE_SKY_STORAGE_KEY}":`,
        error,
      );
    }
  };

  const hydrateLiveSky = () => {
    if (!process.client || typeof window === "undefined") return;
    if (window.localStorage) {
      try {
        const item = window.localStorage.getItem(LIVE_SKY_STORAGE_KEY);
        if (item !== null) {
          liveSkyPreference.value = JSON.parse(item) !== false;
        }
      } catch (error) {
        console.warn(
          `Error reading localStorage key "${LIVE_SKY_STORAGE_KEY}":`,
          error,
        );
      }
    }
    liveSkyReady.value = true;
  };

  const toggleLiveSky = () => {
    if (!liveSkyReady.value) hydrateLiveSky();
    liveSkyPreference.value = !liveSkyPreference.value;
    persistLiveSkyPreference(liveSkyPreference.value);
  };

  const persistNewYearThemeOverride = (value: NewYearThemeOverride) => {
    if (!process.client || typeof window === "undefined" || !window.localStorage) {
      return;
    }
    try {
      window.localStorage.setItem(
        NEW_YEAR_THEME_STORAGE_KEY,
        JSON.stringify(value),
      );
    } catch (error) {
      console.warn(
        `Error writing localStorage key "${NEW_YEAR_THEME_STORAGE_KEY}":`,
        error,
      );
    }
  };

  const hydrateNewYearTheme = () => {
    if (!process.client || typeof window === "undefined") return;
    if (window.localStorage) {
      try {
        const item = window.localStorage.getItem(NEW_YEAR_THEME_STORAGE_KEY);
        if (item !== null) {
          newYearThemeOverride.value = parseNewYearThemeOverride(JSON.parse(item));
        }
      } catch (error) {
        console.warn(
          `Error reading localStorage key "${NEW_YEAR_THEME_STORAGE_KEY}":`,
          error,
        );
      }
    }
    newYearThemeReady.value = true;
  };

  const toggleNewYearTheme = () => {
    if (!newYearThemeReady.value) hydrateNewYearTheme();
    const enabled = resolveNewYearTheme(newYearThemeOverride.value);
    newYearThemeOverride.value = enabled ? "off" : "on";
    persistNewYearThemeOverride(newYearThemeOverride.value);
  };

  const resetToDefaults = () => {
    hydrateClientPreferences();
    cursorDisabled.value = DEFAULT_CURSOR_DISABLED;
    languageSwitchToastEnabled.value = DEFAULT_LANGUAGE_SWITCH_TOAST_ENABLED;
    newYearThemeOverride.value = DEFAULT_NEW_YEAR_THEME;
    persistNewYearThemeOverride(DEFAULT_NEW_YEAR_THEME);
    const defaults = resetPreferenceDefaults();
    uiSounds.value = defaults.uiSounds;
    persistBooleanPref(UI_SOUNDS_STORAGE_KEY, defaults.uiSounds);
    retroCrtEnabled.value = defaults.retroCrtEnabled;
    persistBooleanPref(
      RETRO_CRT_ENABLED_STORAGE_KEY,
      defaults.retroCrtEnabled,
    );
    liveSkyPreference.value = DEFAULT_LIVE_SKY;
    persistLiveSkyPreference(DEFAULT_LIVE_SKY);
    if (process.client && typeof window !== "undefined" && window.localStorage) {
      try {
        const prefersReduced = getPrefersReducedMotion();
        reducedMotion.value = prefersReduced;
      } catch {
        reducedMotion.value = DEFAULT_REDUCED_MOTION;
      }
    } else {
      reducedMotion.value = DEFAULT_REDUCED_MOTION;
    }
    colorMode.preference = DEFAULT_THEME;
    language.value = DEFAULT_LANGUAGE;
    fontSize.value = DEFAULT_FONT_SIZE;
    fontFamily.value = DEFAULT_FONT_FAMILY;
    highContrast.value = DEFAULT_HIGH_CONTRAST;
  };

  return {
    cursorDisabled: computed(() => cursorDisabled.value),
    toggleCursor,
    theme: computed(() => colorMode.preference),
    setTheme,
    language: computed(() => language.value),
    setLanguage,
    reducedMotion: computed(() => reducedMotion.value),
    toggleReducedMotion,
    fontSize: computed(() => fontSize.value),
    setFontSize,
    fontFamily: computed(() => fontFamily.value),
    setFontFamily,
    highContrast: computed(() => highContrast.value),
    toggleHighContrast,
    languageSwitchToastEnabled: computed(() => languageSwitchToastEnabled.value),
    toggleLanguageSwitchToast,
    newYearThemeOverride: computed(() => newYearThemeOverride.value),
    newYearThemeEnabled: computed(
      () =>
        newYearThemeReady.value &&
        resolveNewYearTheme(newYearThemeOverride.value),
    ),
    hydrateNewYearTheme,
    toggleNewYearTheme,
    uiSounds: computed(() => uiSoundsReady.value && uiSounds.value),
    hydrateUiSounds,
    toggleUiSounds,
    retroCrtUnlocked: computed(
      () => retroCrtReady.value && retroCrtUnlocked.value,
    ),
    retroCrtEnabled: computed(
      () =>
        retroCrtReady.value &&
        retroCrtUnlocked.value &&
        retroCrtEnabled.value,
    ),
    hydrateRetroCrt,
    unlockRetroCrt,
    toggleRetroCrt,
    liveSkyEnabled: computed(
      () => liveSkyReady.value && liveSkyPreference.value,
    ),
    hydrateLiveSky,
    toggleLiveSky,
    hydrateClientPreferences,
    resetToDefaults,
  };
}

export const useSettings = () => {
  if (!settingsInstance) {
    settingsInstance = createSettings();
  }
  return settingsInstance;
};

