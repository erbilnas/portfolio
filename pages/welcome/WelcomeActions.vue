<script setup lang="ts">
import { BookOpen, Sparkles, Terminal } from "lucide-vue-next";
import LiquidGlass from "@/components/ui/liquid-glass/LiquidGlass.vue";
import { useResumeDrawer } from "~/composables/use-resume-drawer";

const { t } = useI18n();
const { openResumeDrawer } = useResumeDrawer();

const sites = [
  {
    href: "https://how2.erbilnas.com",
    nameKey: "welcome.sitesHow2",
    hintKey: "welcome.sitesHow2Hint",
    labelKey: "welcome.sitesHow2Aria",
    icon: BookOpen,
  },
  {
    href: "https://skills.erbilnas.com/",
    nameKey: "welcome.sitesSkills",
    hintKey: "welcome.sitesSkillsMark",
    labelKey: "welcome.sitesSkillsAria",
    icon: Sparkles,
  },
  {
    href: "https://scripts.erbilnas.com/",
    nameKey: "welcome.sitesScripts",
    hintKey: "",
    labelKey: "welcome.sitesScriptsAria",
    icon: Terminal,
  },
];

const resumeSegmentClass =
  "inline-flex h-10 items-center justify-center gap-1.5 whitespace-nowrap rounded-[14px] px-3.5 text-sm transition-[color,background-color] duration-150 ease-out focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-foreground";

const siteSegmentClass =
  "group inline-flex h-8 items-center justify-center gap-1 whitespace-nowrap rounded-full px-2 text-[12px] transition-[color,background-color] duration-150 ease-out focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-foreground sm:gap-1.5 sm:px-3 sm:text-[13px]";
</script>

<template>
  <div class="flex max-w-full flex-col items-center gap-2.5">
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
        class="inline-flex max-w-full items-center"
        role="group"
        :aria-label="t('welcome.actionsLabel')"
      >
        <button
          type="button"
          :class="[
            resumeSegmentClass,
            'px-4 font-medium text-neutral-950 hover:bg-neutral-950/[0.06] active:bg-neutral-950/[0.1]',
            'dark:text-white dark:hover:bg-white/[0.1] dark:active:bg-white/[0.14]',
          ]"
          @click="openResumeDrawer"
        >
          <Icon
            name="ph:read-cv-logo"
            :size="18"
            class="shrink-0"
            aria-hidden="true"
          />
          <span>{{ t("common.showResume") }}</span>
        </button>

        <span
          class="mx-0.5 h-5 w-px shrink-0 bg-neutral-950/15 dark:bg-white/20"
          role="separator"
          aria-orientation="vertical"
        />

        <slot />
      </div>
    </LiquidGlass>

    <LiquidGlass
      layout="inline"
      :radius="999"
      :frost="0.12"
      :border="0.05"
      :blur="8"
      container-class="max-w-full"
      class="max-w-full p-0.5"
    >
      <div
        class="inline-flex max-w-full items-center"
        role="group"
        :aria-label="t('welcome.sitesLabel')"
      >
        <template v-for="(site, index) in sites" :key="site.href">
          <span
            v-if="index > 0"
            class="h-4 w-px shrink-0 bg-neutral-950/15 dark:bg-white/20"
            role="separator"
            aria-orientation="vertical"
          />
          <a
            :href="site.href"
            target="_blank"
            rel="noopener noreferrer"
            :aria-label="t(site.labelKey)"
            :class="[
              siteSegmentClass,
              'text-neutral-600 hover:bg-neutral-950/[0.06] hover:text-neutral-950',
              'dark:text-neutral-300 dark:hover:bg-white/[0.08] dark:hover:text-white',
            ]"
          >
            <component
              :is="site.icon"
              class="h-3.5 w-3.5 shrink-0"
              aria-hidden="true"
            />
            <span class="inline-flex items-center gap-1">
              <span>{{ t(site.nameKey) }}</span>
              <span
                v-if="site.hintKey"
                class="hidden text-neutral-500 sm:inline dark:text-neutral-400"
              >
                · {{ t(site.hintKey) }}
              </span>
            </span>
            <span
              aria-hidden="true"
              class="site-arrow text-[0.85em] text-current/70"
            >↗</span>
          </a>
        </template>
      </div>
    </LiquidGlass>
  </div>
</template>

<style scoped>
.site-arrow {
  transition: transform 150ms ease-out;
}

.group:hover .site-arrow,
.group:focus-visible .site-arrow {
  transform: translate(1px, -1px);
}

@media (prefers-reduced-motion: reduce) {
  .site-arrow {
    transition: none;
  }

  .group:hover .site-arrow,
  .group:focus-visible .site-arrow {
    transform: none;
  }
}
</style>
