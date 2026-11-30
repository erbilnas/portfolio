<script setup lang="ts">
import LiquidGlass from "@/components/ui/liquid-glass/LiquidGlass.vue";
import { useResumeDrawer } from "~/composables/use-resume-drawer";

const { t } = useI18n();
const { openResumeDrawer } = useResumeDrawer();

const sites = computed(() => [
  {
    href: "https://skills.erbilnas.com/",
    name: t("welcome.sitesSkills"),
    label: t("welcome.sitesSkillsAria"),
  },
  {
    href: "https://scripts.erbilnas.com/",
    name: t("welcome.sitesScripts"),
    label: t("welcome.sitesScriptsAria"),
  },
]);

const segmentClass =
  "inline-flex h-10 items-center justify-center gap-1.5 rounded-[14px] px-3.5 text-sm transition-[color,background-color] duration-150 ease-out focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-foreground";
</script>

<template>
  <LiquidGlass
    layout="inline"
    :radius="18"
    :frost="0.12"
    :border="0.05"
    :blur="8"
    container-class="w-full max-w-sm sm:w-auto"
    class="flex w-full max-w-sm flex-col gap-0.5 p-1 sm:w-auto sm:max-w-none sm:flex-row sm:items-center"
  >
    <div
      class="flex w-full flex-col gap-0.5 sm:w-auto sm:flex-row sm:items-center"
      role="group"
      :aria-label="t('welcome.actionsLabel')"
    >
      <button
        type="button"
        :class="[
          segmentClass,
          'w-full bg-neutral-950 px-4 font-medium text-white hover:bg-neutral-800 sm:w-auto',
          'dark:bg-white dark:text-neutral-950 dark:hover:bg-neutral-200',
        ]"
        @click="openResumeDrawer"
      >
        <Icon
          name="ph:read-cv-logo"
          :size="18"
          class="shrink-0"
          aria-hidden="true"
        />
        {{ t("common.showResume") }}
      </button>

      <div class="flex w-full items-center justify-center sm:w-auto">
        <a
          v-for="site in sites"
          :key="site.href"
          :href="site.href"
          target="_blank"
          rel="noopener noreferrer"
          :aria-label="site.label"
          :class="[
            segmentClass,
            'text-neutral-600 hover:bg-neutral-950/[0.06] hover:text-neutral-950',
            'dark:text-neutral-300 dark:hover:bg-white/[0.08] dark:hover:text-white',
          ]"
        >
          <span>{{ site.name }}</span>
          <span aria-hidden="true" class="text-[0.85em] text-current/70">↗</span>
        </a>
      </div>
    </div>
  </LiquidGlass>
</template>
