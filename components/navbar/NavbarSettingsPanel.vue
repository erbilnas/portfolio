<script lang="ts" setup>
import type { Locale } from "~/types/i18n";
import { Switch } from "@/components/ui/switch";
import { cn } from "@/lib/utils";
import { toast } from "vue-sonner";
import NavbarSettingsRow from "./SettingsRow.vue";

type SettingsTab = "appearance" | "atmosphere" | "accessibility";

interface Props {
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
}

const props = defineProps<Props>();

const { t, locales } = useI18n();
const { locale, switchLocale } = useI18nLocale();
const isSwitchingLocale = ref(false);
const activeTab = ref<SettingsTab>("appearance");
const tabListRef = ref<HTMLElement | null>(null);

const handleSwitchChange = (
  checked: boolean,
  current: boolean,
  onToggle: () => void,
) => {
  if (checked !== current) onToggle();
};

const handleLocaleChange = async (newLocale: string) => {
  if (newLocale === locale.value) return;

  isSwitchingLocale.value = true;
  try {
    await switchLocale(newLocale as Locale);
  } catch {
    toast.error(t("settings.languageSwitchError"));
  } finally {
    isSwitchingLocale.value = false;
  }
};

// Keep locale button order stable when the active language changes.
const allLocales = computed(() => locales.value);

const tabs: {
  id: SettingsTab;
  labelKey: string;
  hintKey: string;
}[] = [
  {
    id: "appearance",
    labelKey: "settings.tabAppearance",
    hintKey: "settings.tabAppearanceHint",
  },
  {
    id: "atmosphere",
    labelKey: "settings.tabAtmosphere",
    hintKey: "settings.tabAtmosphereHint",
  },
  {
    id: "accessibility",
    labelKey: "settings.tabAccessibility",
    hintKey: "settings.tabAccessibilityHint",
  },
];

const themeOptions = [
  {
    value: "light" as const,
    labelKey: "settings.light",
    previewClass: "bg-white",
    barClass: "bg-neutral-300",
    handler: () => props.onSetLightTheme(),
  },
  {
    value: "dark" as const,
    labelKey: "settings.dark",
    previewClass: "bg-neutral-950",
    barClass: "bg-neutral-600",
    handler: () => props.onSetDarkTheme(),
  },
  {
    value: "system" as const,
    labelKey: "settings.system",
    previewClass: "bg-[linear-gradient(90deg,#fff_50%,#0a0a0a_50%)]",
    barClass: "bg-neutral-400",
    handler: () => props.onSetSystemTheme(),
  },
];

const fontSizeOptions: {
  value: "default" | "large" | "xlarge";
  labelKey: string;
  previewClass: string;
}[] = [
  {
    value: "default",
    labelKey: "settings.fontSizeDefault",
    previewClass: "text-[11px]",
  },
  {
    value: "large",
    labelKey: "settings.fontSizeLarge",
    previewClass: "text-[13px]",
  },
  {
    value: "xlarge",
    labelKey: "settings.fontSizeXLarge",
    previewClass: "text-[15px]",
  },
];

const fontFamilyOptions: {
  value: "sans" | "serif" | "mono";
  labelKey: string;
  faceClass: string;
}[] = [
  {
    value: "sans",
    labelKey: "settings.fontSans",
    faceClass: "font-sans",
  },
  {
    value: "serif",
    labelKey: "settings.fontSerif",
    faceClass: "font-serif",
  },
  {
    value: "mono",
    labelKey: "settings.fontMono",
    faceClass: "font-mono",
  },
];

const providerKeys = [
  "howLongToBeat",
  "youtubeMusic",
  "spotify",
  "goodreads",
  "rss2json",
  "trakt",
  "github",
] as const;

const providers = computed(() =>
  providerKeys.map((key) => ({
    name: t(`footer.providers.${key}.name`),
    description: t(`footer.providers.${key}.description`),
  })),
);

const segmentTrackClass =
  "grid grid-cols-3 gap-0.5 rounded-lg bg-neutral-950/[0.06] p-0.5 dark:bg-white/[0.06]";

const getSegmentButtonClass = (isActive: boolean, isDisabled?: boolean) =>
  cn(
    "inline-flex h-8 items-center justify-center gap-1.5 rounded-md px-1.5 text-[12px] font-medium transition-colors duration-150 ease-out",
    "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-neutral-400 focus-visible:ring-offset-2 focus-visible:ring-offset-white dark:focus-visible:ring-neutral-500 dark:focus-visible:ring-offset-black",
    isActive
      ? "bg-white text-neutral-950 dark:bg-neutral-900 dark:text-white"
      : "text-neutral-600 hover:text-neutral-950 dark:text-neutral-400 dark:hover:text-neutral-100",
    isDisabled && "cursor-not-allowed opacity-50",
  );

const getThemeCardClass = (isActive: boolean) =>
  cn(
    "flex flex-col gap-2 rounded-lg p-2 text-left transition-colors duration-150 ease-out",
    "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-neutral-400 focus-visible:ring-offset-2 focus-visible:ring-offset-white dark:focus-visible:ring-neutral-500 dark:focus-visible:ring-offset-black",
    isActive
      ? "bg-neutral-950 text-white dark:bg-white dark:text-neutral-950"
      : "bg-neutral-950/[0.04] text-neutral-700 hover:bg-neutral-950/[0.07] dark:bg-white/[0.06] dark:text-neutral-300 dark:hover:bg-white/[0.1]",
  );

const tabButtonClass = (isActive: boolean) =>
  cn(
    "min-w-0 flex-1 rounded-md px-2 py-1.5 text-[12px] font-medium transition-colors duration-150 ease-out",
    "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-neutral-400 focus-visible:ring-offset-2 focus-visible:ring-offset-white dark:focus-visible:ring-neutral-500 dark:focus-visible:ring-offset-black",
    isActive
      ? "bg-neutral-950 text-white dark:bg-white dark:text-neutral-950"
      : "text-neutral-600 hover:text-neutral-950 dark:text-neutral-400 dark:hover:text-white",
  );

const setActiveTab = (tab: SettingsTab) => {
  activeTab.value = tab;
};

const focusTab = (tab: SettingsTab) => {
  const button = tabListRef.value?.querySelector<HTMLButtonElement>(
    `#settings-tab-${tab}`,
  );
  button?.focus();
};

const moveTab = (direction: -1 | 1 | "start" | "end") => {
  const index = tabs.findIndex((tab) => tab.id === activeTab.value);
  let nextIndex = index;
  switch (direction) {
    case -1:
      nextIndex = (index - 1 + tabs.length) % tabs.length;
      break;
    case 1:
      nextIndex = (index + 1) % tabs.length;
      break;
    case "start":
      nextIndex = 0;
      break;
    case "end":
      nextIndex = tabs.length - 1;
      break;
    default: {
      const exhaustive: never = direction;
      return exhaustive;
    }
  }
  const nextTab = tabs[nextIndex]?.id;
  if (!nextTab) return;
  setActiveTab(nextTab);
  nextTick(() => focusTab(nextTab));
};

const onTabKeydown = (event: KeyboardEvent) => {
  switch (event.key) {
    case "ArrowLeft":
      event.preventDefault();
      moveTab(-1);
      break;
    case "ArrowRight":
      event.preventDefault();
      moveTab(1);
      break;
    case "Home":
      event.preventDefault();
      moveTab("start");
      break;
    case "End":
      event.preventDefault();
      moveTab("end");
      break;
    default:
      break;
  }
};
</script>

<template>
  <div class="flex flex-col gap-5">
    <div
      ref="tabListRef"
      class="grid grid-cols-3 gap-0.5 rounded-lg bg-neutral-950/[0.06] p-0.5 dark:bg-white/[0.06]"
      role="tablist"
      :aria-label="t('settings.title')"
      @keydown="onTabKeydown"
    >
      <button
        v-for="tab in tabs"
        :id="`settings-tab-${tab.id}`"
        :key="tab.id"
        type="button"
        role="tab"
        :class="tabButtonClass(activeTab === tab.id)"
        :aria-selected="activeTab === tab.id"
        :aria-controls="`settings-panel-${tab.id}`"
        :aria-label="t(tab.hintKey)"
        :tabindex="activeTab === tab.id ? 0 : -1"
        @click="setActiveTab(tab.id)"
      >
        {{ t(tab.labelKey) }}
      </button>
    </div>

    <section
      v-show="activeTab === 'appearance'"
      id="settings-panel-appearance"
      role="tabpanel"
      aria-labelledby="settings-tab-appearance"
      class="flex flex-col gap-4"
    >
      <div class="flex flex-col gap-2">
        <p
          id="theme-label"
          class="text-[12px] font-medium text-neutral-700 dark:text-neutral-300"
        >
          {{ t("settings.theme") }}
        </p>
        <div
          class="grid grid-cols-3 gap-2"
          role="group"
          aria-labelledby="theme-label"
        >
          <button
            v-for="opt in themeOptions"
            :key="opt.value"
            type="button"
            :class="getThemeCardClass(theme === opt.value)"
            :aria-label="t(opt.labelKey)"
            :aria-pressed="theme === opt.value"
            @click="opt.handler"
          >
            <span
              class="relative block h-10 overflow-hidden rounded-md"
              :class="opt.previewClass"
              data-theme-preview
              aria-hidden="true"
            >
              <span
                class="absolute inset-x-2 top-2 h-1 rounded-full"
                :class="opt.barClass"
                data-theme-preview
              />
              <span
                class="absolute inset-x-2 top-4 h-1 w-2/3 rounded-full opacity-70"
                :class="opt.barClass"
                data-theme-preview
              />
            </span>
            <span class="px-0.5 text-[12px] font-medium">{{ t(opt.labelKey) }}</span>
          </button>
        </div>
      </div>

      <div class="flex flex-col gap-2" :aria-busy="isSwitchingLocale">
        <p
          id="language-label"
          class="text-[12px] font-medium text-neutral-700 dark:text-neutral-300"
        >
          {{ t("settings.language") }}
        </p>
        <div
          :class="segmentTrackClass"
          role="group"
          aria-labelledby="language-label"
        >
          <button
            v-for="loc in allLocales"
            :key="loc.code"
            type="button"
            :class="
              getSegmentButtonClass(locale === loc.code, isSwitchingLocale)
            "
            :aria-pressed="locale === loc.code"
            :disabled="isSwitchingLocale"
            @click="handleLocaleChange(loc.code)"
          >
            {{ loc.name }}
          </button>
        </div>
      </div>

      <div class="flex flex-col gap-2">
        <p
          id="font-size-label"
          class="text-[12px] font-medium text-neutral-700 dark:text-neutral-300"
        >
          {{ t("settings.fontSize") }}
        </p>
        <div
          :class="segmentTrackClass"
          role="group"
          aria-labelledby="font-size-label"
        >
          <button
            v-for="opt in fontSizeOptions"
            :key="opt.value"
            type="button"
            :class="[
              getSegmentButtonClass(fontSize === opt.value),
              opt.previewClass,
            ]"
            :aria-pressed="fontSize === opt.value"
            @click="onSetFontSize(opt.value)"
          >
            {{ t(opt.labelKey) }}
          </button>
        </div>
      </div>

      <div class="flex flex-col gap-2">
        <p
          id="font-family-label"
          class="text-[12px] font-medium text-neutral-700 dark:text-neutral-300"
        >
          {{ t("settings.fontFamily") }}
        </p>
        <div
          :class="segmentTrackClass"
          role="group"
          aria-labelledby="font-family-label"
        >
          <button
            v-for="opt in fontFamilyOptions"
            :key="opt.value"
            type="button"
            :class="[
              getSegmentButtonClass(fontFamily === opt.value),
              opt.faceClass,
            ]"
            :aria-pressed="fontFamily === opt.value"
            @click="onSetFontFamily(opt.value)"
          >
            {{ t(opt.labelKey) }}
          </button>
        </div>
      </div>
    </section>

    <section
      v-show="activeTab === 'atmosphere'"
      id="settings-panel-atmosphere"
      role="tabpanel"
      aria-labelledby="settings-tab-atmosphere"
    >
      <div class="divide-y divide-neutral-950/[0.06] dark:divide-white/10">
        <NavbarSettingsRow
          :label="t('settings.newYearTheme')"
          :description="t('settings.newYearThemeDescription')"
          label-id="new-year-theme-label"
          description-id="new-year-theme-description"
        >
          <Switch
            :model-value="newYearThemeEnabled"
            aria-labelledby="new-year-theme-label"
            aria-describedby="new-year-theme-description"
            @update:model-value="
              (v) =>
                handleSwitchChange(
                  v,
                  newYearThemeEnabled,
                  onToggleNewYearTheme,
                )
            "
          />
        </NavbarSettingsRow>

        <NavbarSettingsRow
          :label="t('settings.liveSky')"
          :description="t('settings.liveSkyDescription')"
          label-id="live-sky-label"
          description-id="live-sky-description"
        >
          <Switch
            :model-value="liveSkyEnabled"
            aria-labelledby="live-sky-label"
            aria-describedby="live-sky-description"
            @update:model-value="
              (v) => handleSwitchChange(v, liveSkyEnabled, onToggleLiveSky)
            "
          />
        </NavbarSettingsRow>

        <NavbarSettingsRow
          :label="t('settings.uiSounds')"
          :description="t('settings.uiSoundsDescription')"
          label-id="ui-sounds-label"
          description-id="ui-sounds-description"
        >
          <Switch
            :model-value="uiSounds"
            aria-labelledby="ui-sounds-label"
            aria-describedby="ui-sounds-description"
            @update:model-value="
              (v) => handleSwitchChange(v, uiSounds, onToggleUiSounds)
            "
          />
        </NavbarSettingsRow>

        <NavbarSettingsRow
          v-if="retroCrtUnlocked"
          :label="t('settings.retroCrtTheme')"
          :description="t('settings.retroCrtThemeDescription')"
          label-id="retro-crt-label"
          description-id="retro-crt-description"
        >
          <Switch
            :model-value="retroCrtEnabled"
            aria-labelledby="retro-crt-label"
            aria-describedby="retro-crt-description"
            @update:model-value="
              (v) => handleSwitchChange(v, retroCrtEnabled, onToggleRetroCrt)
            "
          />
        </NavbarSettingsRow>
      </div>
    </section>

    <section
      v-show="activeTab === 'accessibility'"
      id="settings-panel-accessibility"
      role="tabpanel"
      aria-labelledby="settings-tab-accessibility"
    >
      <div class="divide-y divide-neutral-950/[0.06] dark:divide-white/10">
        <NavbarSettingsRow
          :label="t('settings.reducedMotion')"
          :description="t('settings.reducedMotionDescription')"
          label-id="reduced-motion-label"
          description-id="reduced-motion-description"
        >
          <Switch
            :model-value="reducedMotion"
            aria-labelledby="reduced-motion-label"
            aria-describedby="reduced-motion-description"
            @update:model-value="
              (v) =>
                handleSwitchChange(v, reducedMotion, onToggleReducedMotion)
            "
          />
        </NavbarSettingsRow>

        <NavbarSettingsRow
          :label="t('settings.highContrast')"
          :description="t('settings.highContrastDescription')"
          label-id="high-contrast-label"
          description-id="high-contrast-description"
        >
          <Switch
            :model-value="highContrast"
            aria-labelledby="high-contrast-label"
            aria-describedby="high-contrast-description"
            @update:model-value="
              (v) => handleSwitchChange(v, highContrast, onToggleHighContrast)
            "
          />
        </NavbarSettingsRow>

        <NavbarSettingsRow
          :label="t('settings.disableCustomCursor')"
          :description="t('settings.disableCustomCursorDescription')"
          label-id="cursor-label"
          description-id="cursor-description"
        >
          <Switch
            :model-value="cursorDisabled"
            aria-labelledby="cursor-label"
            aria-describedby="cursor-description"
            @update:model-value="
              (v) => handleSwitchChange(v, cursorDisabled, onToggleCursor)
            "
          />
        </NavbarSettingsRow>

        <NavbarSettingsRow
          :label="t('settings.languageSwitchToast')"
          :description="t('settings.languageSwitchToastDescription')"
          label-id="language-switch-toast-label"
          description-id="language-switch-toast-description"
        >
          <Switch
            :model-value="languageSwitchToastEnabled"
            aria-labelledby="language-switch-toast-label"
            aria-describedby="language-switch-toast-description"
            @update:model-value="
              (v) =>
                handleSwitchChange(
                  v,
                  languageSwitchToastEnabled,
                  onToggleLanguageSwitchToast,
                )
            "
          />
        </NavbarSettingsRow>
      </div>
    </section>

    <details class="group border-t border-neutral-950/[0.06] pt-4 dark:border-white/10">
      <summary
        class="flex cursor-pointer list-none items-center justify-between gap-3 text-[12px] font-medium text-neutral-700 marker:content-none dark:text-neutral-300 [&::-webkit-details-marker]:hidden"
      >
        <span id="sources-label">{{ t("settings.sources") }}</span>
        <span
          class="text-neutral-400 transition-transform duration-150 group-open:rotate-180 dark:text-neutral-500"
          aria-hidden="true"
        >
          ▾
        </span>
      </summary>
      <ul class="mt-3 flex flex-col gap-2" aria-labelledby="sources-label">
        <li
          v-for="{ name, description } in providers"
          :key="name"
          class="flex items-baseline justify-between gap-4"
        >
          <span
            class="shrink-0 text-[12px] font-medium text-neutral-950 dark:text-white"
          >
            {{ name }}
          </span>
          <span
            class="min-w-0 text-right text-[11px] leading-snug text-neutral-600 dark:text-neutral-400"
          >
            {{ description }}
          </span>
        </li>
      </ul>
    </details>
  </div>
</template>
