<script lang="ts" setup>
import { Marquee } from "~/components/ui/marquee";
import { useProjectCaseStudy } from "~/composables/use-project-case-study";
import { useSettings } from "~/composables/settings";
import type { Project } from "~/types/projects";

defineProps<{
  projects: Project[];
}>();

const { t } = useI18n();
const { reducedMotion } = useSettings();
const { openRepoCaseStudy } = useProjectCaseStudy();
</script>

<template>
  <div
    v-if="projects.length > 0"
    class="w-full max-w-6xl pt-2 md:pt-4"
  >
    <p
      class="mb-3 text-[13px] text-neutral-600 dark:text-neutral-300"
    >
      {{ t("projects.openSource") }}
    </p>

    <Marquee
      v-if="!reducedMotion"
      :pause-on-hover="true"
      :repeat="2"
      class="p-0 [--duration:50s] [--gap:1.5rem]"
    >
      <button
        v-for="project in projects"
        :key="project.key"
        type="button"
        class="inline-flex shrink-0 items-center gap-1.5 text-sm font-medium text-neutral-800 transition-colors hover:text-neutral-950 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-neutral-950 focus-visible:ring-offset-2 focus-visible:ring-offset-white dark:text-neutral-100 dark:hover:text-white dark:focus-visible:ring-white dark:focus-visible:ring-offset-black"
        :aria-label="t('projects.caseStudy.openLabel', { name: project.name })"
        @click="openRepoCaseStudy(project)"
      >
        <span class="whitespace-nowrap">{{ project.name }}</span>
      </button>
    </Marquee>

    <ul
      v-else
      class="flex flex-wrap gap-x-6 gap-y-2"
    >
      <li
        v-for="project in projects"
        :key="project.key"
      >
        <button
          type="button"
          class="inline-flex items-center gap-1.5 text-sm font-medium text-neutral-800 transition-colors hover:text-neutral-950 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-neutral-950 focus-visible:ring-offset-2 focus-visible:ring-offset-white dark:text-neutral-100 dark:hover:text-white dark:focus-visible:ring-white dark:focus-visible:ring-offset-black"
          :aria-label="t('projects.caseStudy.openLabel', { name: project.name })"
          @click="openRepoCaseStudy(project)"
        >
          <span class="whitespace-nowrap">{{ project.name }}</span>
        </button>
      </li>
    </ul>
  </div>
</template>
