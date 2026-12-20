import { useSettings } from "@/composables/settings";
import { useUiSounds } from "@/composables/use-ui-sounds";

export const useNavbarSettings = () => {
  const sounds = useUiSounds();
  const settingsDrawerOpen = ref(false);
  const cursorDisabled = ref(false);
  const theme = ref<"light" | "dark" | "system">("system");
  const reducedMotion = ref(false);
  const fontSize = ref<"default" | "large" | "xlarge">("default");
  const fontFamily = ref<"sans" | "serif" | "mono">("sans");
  const highContrast = ref(false);
  const languageSwitchToastEnabled = ref(true);
  const newYearThemeEnabled = ref(false);
  const persona = ref<"engineer" | "recruiter" | "player">("engineer");
  const uiSounds = ref(false);
  const retroCrtUnlocked = ref(false);
  const retroCrtEnabled = ref(false);
  const liveSkyEnabled = ref(true);

  // Lazy load settings to avoid initialization order issues
  let settingsComposable: ReturnType<typeof useSettings> | null = null;
  let toggleCursor: (() => void) | null = null;
  let setTheme: ((theme: "light" | "dark" | "system") => void) | null = null;

  const syncSetting = <T>(
    settingsGetter: () => T,
    localRef: { value: T },
    validator?: (v: T) => boolean
  ) => {
    const val = settingsGetter();
    if (validator ? validator(val) : true) {
      localRef.value = val;
    }
  };

  // Initialize settings after mount to avoid initialization order issues
  const initializeSettings = () => {
    if (!settingsComposable && process.client) {
      try {
        settingsComposable = useSettings();
        const settings = settingsComposable;
        settings.hydrateUiSounds();
        settings.hydrateRetroCrt();
        settings.hydrateLiveSky();
        // Sync initial values
        cursorDisabled.value = settings.cursorDisabled.value;
        syncSetting(
          () => settings.theme.value,
          theme,
          (v) => v === "light" || v === "dark" || v === "system"
        );
        reducedMotion.value = settings.reducedMotion.value;
        fontSize.value = settings.fontSize.value;
        fontFamily.value = settings.fontFamily.value;
        highContrast.value = settings.highContrast.value;
        languageSwitchToastEnabled.value = settings.languageSwitchToastEnabled.value;
        newYearThemeEnabled.value = settings.newYearThemeEnabled.value;
        persona.value = settings.persona.value;
        uiSounds.value = settings.uiSounds.value;
        retroCrtUnlocked.value = settings.retroCrtUnlocked.value;
        retroCrtEnabled.value = settings.retroCrtEnabled.value;
        liveSkyEnabled.value = settings.liveSkyEnabled.value;

        toggleCursor = settings.toggleCursor;
        setTheme = settings.setTheme;

        // Watch for changes
        watch(
          settings.cursorDisabled,
          (newValue) => { cursorDisabled.value = newValue; },
          { immediate: true }
        );
        watch(
          settings.theme,
          (newValue) => {
            theme.value =
              newValue === "light" || newValue === "dark" || newValue === "system"
                ? newValue
                : "system";
          },
          { immediate: true }
        );
        watch(
          settings.reducedMotion,
          (newValue) => { reducedMotion.value = newValue; },
          { immediate: true }
        );
        watch(
          settings.fontSize,
          (newValue) => { fontSize.value = newValue; },
          { immediate: true }
        );
        watch(
          settings.fontFamily,
          (newValue) => { fontFamily.value = newValue; },
          { immediate: true }
        );
        watch(
          settings.highContrast,
          (newValue) => { highContrast.value = newValue; },
          { immediate: true }
        );
        watch(
          settings.languageSwitchToastEnabled,
          (newValue) => { languageSwitchToastEnabled.value = newValue; },
          { immediate: true }
        );
        watch(
          settings.newYearThemeEnabled,
          (newValue) => { newYearThemeEnabled.value = newValue; },
          { immediate: true }
        );
        watch(
          settings.persona,
          (newValue) => { persona.value = newValue; },
          { immediate: true }
        );
        watch(
          settings.uiSounds,
          (newValue) => { uiSounds.value = newValue; },
          { immediate: true }
        );
        watch(
          settings.retroCrtUnlocked,
          (newValue) => { retroCrtUnlocked.value = newValue; },
          { immediate: true }
        );
        watch(
          settings.retroCrtEnabled,
          (newValue) => { retroCrtEnabled.value = newValue; },
          { immediate: true }
        );
        watch(
          settings.liveSkyEnabled,
          (newValue) => { liveSkyEnabled.value = newValue; },
          { immediate: true }
        );
      } catch (error) {
        console.warn("Settings not ready yet:", error);
      }
    }
    return settingsComposable;
  };

  const openSettingsDrawer = () => {
    settingsDrawerOpen.value = true;
  };

  const closeSettingsDrawer = () => {
    settingsDrawerOpen.value = false;
  };

  const setLightTheme = () => {
    setTheme?.("light");
    sounds.playTheme();
  };
  const setDarkTheme = () => {
    setTheme?.("dark");
    sounds.playTheme();
  };
  const setSystemTheme = () => {
    setTheme?.("system");
    sounds.playTheme();
  };

  const handleToggleCursor = () => {
    toggleCursor?.();
    sounds.playClick();
  };

  const handleToggleReducedMotion = () => {
    settingsComposable?.toggleReducedMotion();
    sounds.playClick();
  };
  const handleSetFontSize = (size: "default" | "large" | "xlarge") => {
    settingsComposable?.setFontSize(size);
    sounds.playClick();
  };
  const handleSetFontFamily = (family: "sans" | "serif" | "mono") => {
    settingsComposable?.setFontFamily(family);
    sounds.playClick();
  };
  const handleToggleHighContrast = () => {
    settingsComposable?.toggleHighContrast();
    sounds.playClick();
  };
  const handleToggleLanguageSwitchToast = () => {
    settingsComposable?.toggleLanguageSwitchToast();
    sounds.playClick();
  };
  const handleToggleNewYearTheme = () => {
    settingsComposable?.toggleNewYearTheme();
    sounds.playClick();
  };
  const handleSetPersona = (value: "engineer" | "recruiter" | "player") => {
    settingsComposable?.setPersona(value);
    sounds.playClick();
  };
  const handleToggleUiSounds = () => {
    const enabling = !settingsComposable?.uiSounds.value;
    settingsComposable?.toggleUiSounds();
    if (enabling) sounds.playClick();
  };
  const handleToggleRetroCrt = () => {
    settingsComposable?.toggleRetroCrt();
    sounds.playClick();
  };
  const handleToggleLiveSky = () => {
    settingsComposable?.toggleLiveSky();
    sounds.playClick();
  };
  const handleResetToDefaults = () => settingsComposable?.resetToDefaults();

  return {
    settingsDrawerOpen,
    cursorDisabled,
    theme,
    reducedMotion,
    fontSize,
    fontFamily,
    highContrast,
    languageSwitchToastEnabled,
    newYearThemeEnabled,
    persona,
    uiSounds,
    retroCrtUnlocked,
    retroCrtEnabled,
    liveSkyEnabled,
    initializeSettings,
    openSettingsDrawer,
    closeSettingsDrawer,
    setLightTheme,
    setDarkTheme,
    setSystemTheme,
    handleToggleCursor,
    handleToggleReducedMotion,
    handleSetFontSize,
    handleSetFontFamily,
    handleToggleHighContrast,
    handleToggleLanguageSwitchToast,
    handleToggleNewYearTheme,
    handleSetPersona,
    handleToggleUiSounds,
    handleToggleRetroCrt,
    handleToggleLiveSky,
    handleResetToDefaults,
  };
};
