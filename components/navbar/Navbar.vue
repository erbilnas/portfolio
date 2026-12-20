<script lang="ts" setup>
import NavbarDesktop from "./NavbarDesktop.vue";
import NavbarMobile from "./NavbarMobile.vue";
import NavbarSettingsDrawer from "./NavbarSettingsDrawer.vue";
import ResumeDrawer from "@/components/ResumeDrawer.vue";
import CommandHost from "@/components/command/CommandHost.vue";
import {
  useNavbarNavigation,
  useNavbarScroll,
  useNavbarMobile,
  useNavbarSettings,
} from "@/composables/navbar";
import { useCommandPalette } from "@/composables/use-command-palette";
import { useTerminalDrawer } from "@/composables/use-terminal-drawer";

const { navigationItems } = useNavbarNavigation();
const { setupScrollListeners } = useNavbarScroll();
const {
  mobileMenuOpen,
  toggleMobileMenu,
  closeMobileMenu,
  handleNavItemClick,
} = useNavbarMobile();
const {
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
} = useNavbarSettings();
const { open: commandPaletteOpen } = useCommandPalette();
const { open: terminalDrawerOpen } = useTerminalDrawer();

const navigationItemsWithSettings = computed(() => {
  return navigationItems.value.map((item) => {
    if (item.id === "settings") {
      return {
        ...item,
        action: openSettingsDrawer,
      };
    }
    return item;
  });
});

watch([commandPaletteOpen, terminalDrawerOpen], ([paletteOpen, terminalOpen]) => {
  if (paletteOpen || terminalOpen) closeMobileMenu();
});

let cleanupScrollListeners: (() => void) | null = null;

onMounted(() => {
  initializeSettings();
  cleanupScrollListeners = setupScrollListeners();
});

onUnmounted(() => {
  if (cleanupScrollListeners) {
    cleanupScrollListeners();
  }
});
</script>

<template>
  <!-- CSS breakpoints so SSR paints the matching chrome before hydration. -->
  <div class="hidden md:block">
    <NavbarDesktop :navigation-items="navigationItemsWithSettings" />
  </div>

  <NavbarMobile
    class="md:hidden"
    :navigation-items="navigationItemsWithSettings"
    :mobile-menu-open="mobileMenuOpen"
    @toggle-menu="toggleMobileMenu"
    @nav-item-click="handleNavItemClick"
    @overlay-click="closeMobileMenu"
  />

  <NavbarSettingsDrawer
    v-model:open="settingsDrawerOpen"
    :cursor-disabled="cursorDisabled"
    :theme="theme"
    :reduced-motion="reducedMotion"
    :font-size="fontSize"
    :font-family="fontFamily"
    :high-contrast="highContrast"
    :language-switch-toast-enabled="languageSwitchToastEnabled"
    :new-year-theme-enabled="newYearThemeEnabled"
    :persona="persona"
    :ui-sounds="uiSounds"
    :retro-crt-unlocked="retroCrtUnlocked"
    :retro-crt-enabled="retroCrtEnabled"
    :live-sky-enabled="liveSkyEnabled"
    :on-toggle-cursor="handleToggleCursor"
    :on-set-light-theme="setLightTheme"
    :on-set-dark-theme="setDarkTheme"
    :on-set-system-theme="setSystemTheme"
    :on-toggle-reduced-motion="handleToggleReducedMotion"
    :on-set-font-size="handleSetFontSize"
    :on-set-font-family="handleSetFontFamily"
    :on-toggle-high-contrast="handleToggleHighContrast"
    :on-toggle-language-switch-toast="handleToggleLanguageSwitchToast"
    :on-toggle-new-year-theme="handleToggleNewYearTheme"
    :on-set-persona="handleSetPersona"
    :on-toggle-ui-sounds="handleToggleUiSounds"
    :on-toggle-retro-crt="handleToggleRetroCrt"
    :on-toggle-live-sky="handleToggleLiveSky"
    :on-reset-to-defaults="handleResetToDefaults"
  />

  <ResumeDrawer />
  <CommandHost />
</template>
