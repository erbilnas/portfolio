<script setup lang="ts">
import LiquidGlass from "@/components/ui/liquid-glass/LiquidGlass.vue";
import GlassLayer from "@/components/ui/liquid-glass/GlassLayer.vue";
import { useLiquidGlass } from "~/composables/use-liquid-glass";
import { useResumeDrawer } from "~/composables/use-resume-drawer";

const { t } = useI18n();
const { openResumeDrawer } = useResumeDrawer();
const { enabled } = useLiquidGlass();

const sites = [
  {
    href: "https://skills.erbilnas.com/",
    nameKey: "welcome.sitesSkills",
    labelKey: "welcome.sitesSkillsAria",
    markKey: "welcome.sitesSkillsMark",
  },
  {
    href: "https://scripts.erbilnas.com/",
    nameKey: "welcome.sitesScripts",
    labelKey: "welcome.sitesScriptsAria",
    markKey: "",
  },
];

const segmentClass =
  "inline-flex h-10 items-center justify-center gap-1.5 whitespace-nowrap rounded-[14px] px-3.5 text-sm transition-[color,background-color] duration-150 ease-out focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-foreground";
</script>

<template>
  <div class="flex max-w-full flex-col items-center gap-3">
    <LiquidGlass
      layout="inline"
      :radius="18"
      :frost="0.12"
      :border="0.05"
      :blur="8"
      container-class="max-w-full"
      class="max-w-full p-1"
    >
      <div
        class="relative isolate inline-flex max-w-full items-center"
        data-glass-host=""
        role="toolbar"
        :aria-label="t('welcome.actionsLabel')"
      >
        <GlassLayer
          v-if="enabled"
          material="clear"
          :tint="0.55"
          :blur="8"
          :swell="true"
          :pull="false"
        />
        <button
          type="button"
          :class="[
            segmentClass,
            'relative z-10 px-4 font-medium text-neutral-950 hover:bg-neutral-950/[0.06] active:bg-neutral-950/[0.1]',
            'dark:text-white dark:hover:bg-white/[0.1] dark:active:bg-white/[0.14]',
          ]"
          @click="openResumeDrawer"
        >
          <Icon
            name="ph:read-cv-logo"
            :size="18"
            class="relative z-10 shrink-0"
            aria-hidden="true"
          />
          <span class="relative z-10">{{ t("common.showResume") }}</span>
        </button>

        <span
          class="relative z-10 mx-0.5 h-5 w-px shrink-0 bg-neutral-950/15 dark:bg-white/20"
          role="separator"
          aria-orientation="vertical"
        />

        <div class="relative z-10">
          <slot />
        </div>
      </div>
    </LiquidGlass>

    <div
      class="flex items-center justify-center"
      role="group"
      :aria-label="t('welcome.sitesLabel')"
    >
      <a
        v-for="site in sites"
        :key="site.href"
        :href="site.href"
        target="_blank"
        rel="noopener noreferrer"
        :aria-label="t(site.labelKey)"
        :class="[
          segmentClass,
          'text-neutral-600 hover:bg-neutral-950/[0.06] hover:text-neutral-950',
          'dark:text-neutral-300 dark:hover:bg-white/[0.08] dark:hover:text-white',
        ]"
      >
        <span class="inline-flex items-center gap-1">
          <span>{{ t(site.nameKey) }}</span>
          <span
            v-if="site.markKey"
            class="inline-flex h-4 items-center justify-center rounded-[4px] border px-[5px] text-[10px] font-medium leading-none tracking-[0.08em] [border-color:color-mix(in_srgb,currentColor_50%,transparent)]"
          >
            {{ t(site.markKey) }}
          </span>
        </span>
        <span aria-hidden="true" class="text-[0.85em] text-current/70">↗</span>
      </a>
    </div>
  </div>
</template>
