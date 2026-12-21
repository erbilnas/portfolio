<script lang="ts" setup>
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { Button } from "@/components/ui/button";
import { RotateCcw } from "lucide-vue-next";
import { toast } from "vue-sonner";
import type { Locale } from "~/types/i18n";
import { useSettings } from "@/composables/settings";
import { isSettingsAtDefaults } from "@/utils/settings-defaults";
import NavbarSettingsPanel from "./NavbarSettingsPanel.vue";

interface Props {
  open: boolean;
  cursorDisabled: boolean;
  theme: "light" | "dark" | "system";
  reducedMotion: boolean;
  fontSize: "default" | "large" | "xlarge";
  fontFamily: "sans" | "serif" | "mono";
  highContrast: boolean;
  languageSwitchToastEnabled: boolean;
  newYearThemeEnabled: boolean;
  uiSounds: boolean;
  retroCrtUnlocked: boolean;
  retroCrtEnabled: boolean;
  liveSkyEnabled: boolean;
  onToggleCursor: () => void;
  onSetLightTheme: () => void;
  onSetDarkTheme: () => void;
  onSetSystemTheme: () => void;
  onToggleReducedMotion: () => void;
  onSetFontSize: (size: "default" | "large" | "xlarge") => void;
  onSetFontFamily: (family: "sans" | "serif" | "mono") => void;
  onToggleHighContrast: () => void;
  onToggleLanguageSwitchToast: () => void;
  onToggleNewYearTheme: () => void;
  onToggleUiSounds: () => void;
  onToggleRetroCrt: () => void;
  onToggleLiveSky: () => void;
  onResetToDefaults: () => void;
}

const props = defineProps<Props>();

const emit = defineEmits<{
  "update:open": [value: boolean];
}>();

const { t, locales } = useI18n();
const { locale, switchLocale } = useI18nLocale();
const settings = useSettings();
const isResetting = ref(false);

const isOpen = computed({
  get: () => props.open,
  set: (value) => emit("update:open", value),
});

const appConfig = useAppConfig();
const version = (appConfig as { version?: string }).version ?? "Unknown";

// Stay false through SSR and the first client render so Reset styling hydrates cleanly.
const reducedMotionDefault = ref(false);

onMounted(() => {
  if (typeof window !== "undefined" && window.matchMedia) {
    reducedMotionDefault.value = window.matchMedia(
      "(prefers-reduced-motion: reduce)",
    ).matches;
  }
});

const isAtDefaults = computed(() =>
  isSettingsAtDefaults(
    {
      cursorDisabled: props.cursorDisabled,
      theme: props.theme,
      reducedMotion: props.reducedMotion,
      fontSize: props.fontSize,
      fontFamily: props.fontFamily,
      highContrast: props.highContrast,
      languageSwitchToastEnabled: props.languageSwitchToastEnabled,
      newYearThemeOverride: settings.newYearThemeOverride.value,
      uiSounds: props.uiSounds,
      retroCrtEnabled: props.retroCrtEnabled,
      liveSkyEnabled: props.liveSkyEnabled,
      locale: locale.value,
    },
    reducedMotionDefault.value,
  ),
);

const themeLabel = computed(() => {
  switch (props.theme) {
    case "light":
      return t("settings.light");
    case "dark":
      return t("settings.dark");
    case "system":
      return t("settings.system");
    default: {
      const exhaustive: never = props.theme;
      return exhaustive;
    }
  }
});

const fontFamilyLabel = computed(() => {
  switch (props.fontFamily) {
    case "sans":
      return t("settings.fontSans");
    case "serif":
      return t("settings.fontSerif");
    case "mono":
      return t("settings.fontMono");
    default: {
      const exhaustive: never = props.fontFamily;
      return exhaustive;
    }
  }
});

const localeName = computed(() => {
  const match = locales.value.find((item) => item.code === locale.value);
  return match?.name ?? locale.value;
});

const activeSummary = computed(
  () => `${themeLabel.value} · ${localeName.value} · ${fontFamilyLabel.value}`,
);

const handleReset = async () => {
  props.onResetToDefaults();
  if (locale.value !== "en") {
    isResetting.value = true;
    try {
      await switchLocale("en" as Locale);
    } catch {
      toast.error(t("settings.languageSwitchError"));
    } finally {
      isResetting.value = false;
    }
  }
  toast.success(t("settings.resetSuccess"));
};
</script>

<template>
  <Sheet v-model:open="isOpen">
    <SheetContent
      side="right"
      overlay-class="z-[70]"
      class="z-[70] flex h-full w-full flex-col gap-0 overflow-hidden p-0 sm:max-w-md"
    >
      <SheetHeader
        class="shrink-0 space-y-1 border-b border-neutral-950/[0.06] px-5 py-4 pr-12 text-left dark:border-white/10"
      >
        <SheetTitle
          class="text-base font-semibold tracking-tight text-neutral-950 dark:text-white"
        >
          {{ t("settings.title") }}
        </SheetTitle>
        <p
          class="truncate text-[12px] text-neutral-600 dark:text-neutral-400"
        >
          {{ activeSummary }}
        </p>
        <SheetDescription class="sr-only">
          {{ t("nav.multipleLanguagesSupported") }}
        </SheetDescription>
      </SheetHeader>

      <div class="min-h-0 flex-1 overflow-y-auto px-5 py-4 scrollbar-thin">
        <NavbarSettingsPanel
          :cursor-disabled="cursorDisabled"
          :theme="theme"
          :reduced-motion="reducedMotion"
          :font-size="fontSize"
          :font-family="fontFamily"
          :high-contrast="highContrast"
          :language-switch-toast-enabled="languageSwitchToastEnabled"
          :new-year-theme-enabled="newYearThemeEnabled"
          :ui-sounds="uiSounds"
          :retro-crt-unlocked="retroCrtUnlocked"
          :retro-crt-enabled="retroCrtEnabled"
          :live-sky-enabled="liveSkyEnabled"
          :on-toggle-cursor="onToggleCursor"
          :on-set-light-theme="onSetLightTheme"
          :on-set-dark-theme="onSetDarkTheme"
          :on-set-system-theme="onSetSystemTheme"
          :on-toggle-reduced-motion="onToggleReducedMotion"
          :on-set-font-size="onSetFontSize"
          :on-set-font-family="onSetFontFamily"
          :on-toggle-high-contrast="onToggleHighContrast"
          :on-toggle-language-switch-toast="onToggleLanguageSwitchToast"
          :on-toggle-new-year-theme="onToggleNewYearTheme"
          :on-toggle-ui-sounds="onToggleUiSounds"
          :on-toggle-retro-crt="onToggleRetroCrt"
          :on-toggle-live-sky="onToggleLiveSky"
        />
      </div>

      <footer
        class="flex shrink-0 items-center justify-between gap-3 border-t border-neutral-950/[0.06] px-5 py-3.5 dark:border-white/10"
      >
        <p
          class="text-[11px] tabular-nums text-neutral-600 dark:text-neutral-400"
        >
          {{ t("settings.version") }} {{ version }}
        </p>
        <Button
          type="button"
          :variant="isAtDefaults ? 'ghost' : 'outline'"
          size="sm"
          class="gap-1.5 text-[12px]"
          :class="
            isAtDefaults
              ? 'text-neutral-600 hover:text-neutral-950 dark:text-neutral-400 dark:hover:text-white'
              : ''
          "
          :disabled="isResetting"
          :aria-label="t('settings.resetToDefaults')"
          :title="t('settings.resetToDefaultsDescription')"
          @click="handleReset"
        >
          <RotateCcw class="size-3 shrink-0" aria-hidden="true" />
          {{ t("settings.resetToDefaults") }}
        </Button>
      </footer>
    </SheetContent>
  </Sheet>
</template>
