<script lang="ts" setup>
import { Button } from "@/components/ui/button";
import {
  Sheet,
  SheetClose,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { useProjectCaseStudy } from "~/composables/use-project-case-study";
import {
  isExternalUrl,
  toAppCaseStudy,
  toRepoCaseStudy,
  type CaseStudyHighlightKey,
  type CaseStudyStat,
} from "~/utils/project-case-study";

const primaryActionClass =
  "gap-2 border-0 bg-neutral-950 text-white shadow-none hover:bg-neutral-800 hover:text-white focus-visible:ring-2 focus-visible:ring-neutral-950 focus-visible:ring-offset-2 focus-visible:ring-offset-white dark:bg-white dark:text-neutral-950 dark:hover:bg-neutral-200 dark:hover:text-neutral-950 dark:focus-visible:ring-white dark:focus-visible:ring-offset-neutral-950";

const secondaryActionClass =
  "gap-2 border border-neutral-950/55 bg-neutral-900/[0.08] text-neutral-950 shadow-none hover:border-neutral-950/75 hover:bg-neutral-900/[0.14] hover:text-neutral-950 focus-visible:ring-2 focus-visible:ring-neutral-950 focus-visible:ring-offset-2 focus-visible:ring-offset-white dark:border-white/40 dark:bg-white/15 dark:text-white dark:hover:border-white/60 dark:hover:bg-white/25 dark:hover:text-white dark:focus-visible:ring-white dark:focus-visible:ring-offset-neutral-950";

const { t, te, locale } = useI18n();
const { open, source } = useProjectCaseStudy();

const caseLine = (id: string, key: "problem" | "stack" | "outcome") => {
  const path = `projects.apps.${id}.${key}`;
  return te(path) ? t(path) : "";
};

const view = computed(() => {
  const current = source.value;
  if (!current) return null;

  switch (current.kind) {
    case "repo":
      return toRepoCaseStudy(current.project, locale.value);
    case "app": {
      const id = current.app.id;
      return toAppCaseStudy({
        app: current.app,
        name: t(`projects.apps.${id}.name`),
        tagline: t(`projects.apps.${id}.tagline`),
        problem: caseLine(id, "problem"),
        stack: caseLine(id, "stack"),
        outcome: caseLine(id, "outcome"),
      });
    }
    default: {
      const _exhaustive: never = current;
      return _exhaustive;
    }
  }
});

const highlightLabel = (key: CaseStudyHighlightKey) => {
  switch (key) {
    case "overview":
      return t("projects.caseStudy.overview");
    case "language":
      return t("projects.caseStudy.language");
    case "topics":
      return t("projects.caseStudy.topics");
    case "homepage":
      return t("projects.caseStudy.homepage");
    case "problem":
      return t("projects.caseStudy.problem");
    case "stack":
      return t("projects.caseStudy.stack");
    case "outcome":
      return t("projects.caseStudy.outcome");
    case "year":
      return t("projects.caseStudy.year");
    default: {
      const _exhaustive: never = key;
      return _exhaustive;
    }
  }
};

const statLabel = (stat: CaseStudyStat) => {
  switch (stat.key) {
    case "stars":
      return t("projects.caseStudy.stars");
    case "forks":
      return t("projects.caseStudy.forks");
    case "updated":
      return t("projects.caseStudy.updated");
    case "year":
      return t("projects.caseStudy.year");
    default: {
      const _exhaustive: never = stat.key;
      return _exhaustive;
    }
  }
};

const liveIsExternal = computed(() =>
  view.value?.liveUrl ? isExternalUrl(view.value.liveUrl) : false,
);
</script>

<template>
  <Sheet v-model:open="open">
    <SheetContent
      side="right"
      :show-close="false"
      overlay-class="z-[70]"
      class="z-[70] flex h-full w-full flex-col gap-0 overflow-hidden bg-white p-0 dark:bg-neutral-950 sm:max-w-lg"
    >
      <div
        class="flex shrink-0 items-center gap-3 border-b border-neutral-200 px-4 py-3 sm:px-5 dark:border-white/15"
      >
        <SheetHeader class="min-w-0 flex-1 space-y-0 p-0 text-left">
          <SheetTitle
            class="truncate text-base font-medium tracking-tight text-neutral-950 dark:text-white"
          >
            {{ view?.name ?? t("projects.caseStudy.title") }}
          </SheetTitle>
          <SheetDescription class="sr-only">
            {{ t("projects.caseStudy.description") }}
          </SheetDescription>
        </SheetHeader>

        <SheetClose
          class="inline-flex size-9 items-center justify-center rounded-md text-neutral-500 transition-colors hover:bg-neutral-950/5 hover:text-neutral-950 focus:outline-none focus-visible:ring-2 focus-visible:ring-neutral-400 focus-visible:ring-offset-2 dark:text-neutral-400 dark:hover:bg-white/10 dark:hover:text-white dark:focus-visible:ring-neutral-500"
        >
          <Icon name="ph:x" :size="18" />
          <span class="sr-only">{{ t("common.close") }}</span>
        </SheetClose>
      </div>

      <div
        v-if="view"
        class="min-h-0 flex-1 overflow-y-auto px-4 py-5 sm:px-5"
      >
        <div
          v-if="view.image"
          class="mb-5 flex h-28 items-center"
        >
          <img
            :src="view.image"
            :alt="view.name"
            width="512"
            height="512"
            class="max-h-full max-w-[12rem] object-contain object-left"
            :class="view.imageFit === 'cover' ? 'object-cover' : 'object-contain'"
          />
        </div>

        <p
          v-if="view.description"
          class="text-sm leading-relaxed text-neutral-600 dark:text-neutral-300"
        >
          {{ view.description }}
        </p>
        <p
          v-else
          class="text-sm leading-relaxed text-neutral-500 dark:text-neutral-400"
        >
          {{ t("projects.caseStudy.noDescription") }}
        </p>

        <p
          v-if="view.badges.length > 0"
          class="mt-4 text-sm text-neutral-600 dark:text-neutral-300"
        >
          <span class="sr-only">{{ t("projects.caseStudy.stack") }}: </span>
          <span
            v-for="(badge, index) in view.badges"
            :key="badge"
          >
            <span
              v-if="index > 0"
              aria-hidden="true"
            > · </span>{{ badge }}
          </span>
        </p>

        <dl
          v-if="view.stats.length > 0"
          class="mt-5 grid grid-cols-2 gap-x-4 gap-y-3 sm:grid-cols-3"
        >
          <div
            v-for="stat in view.stats"
            :key="stat.key"
          >
            <dt class="text-xs text-neutral-500 dark:text-neutral-400">
              {{ statLabel(stat) }}
            </dt>
            <dd class="mt-0.5 text-sm tabular-nums text-neutral-950 dark:text-white">
              {{ stat.value }}
            </dd>
          </div>
        </dl>

        <section
          v-if="view.highlights.length > 0"
          class="mt-6"
        >
          <h3 class="text-sm font-medium text-neutral-950 dark:text-white">
            {{ t("projects.caseStudy.highlights") }}
          </h3>
          <dl class="mt-3 flex flex-col gap-3">
            <div
              v-for="highlight in view.highlights"
              :key="highlight.key"
            >
              <dt class="text-xs text-neutral-500 dark:text-neutral-400">
                {{ highlightLabel(highlight.key) }}
              </dt>
              <dd class="mt-0.5 text-sm leading-relaxed text-neutral-700 dark:text-neutral-200">
                <a
                  v-if="highlight.key === 'homepage'"
                  :href="highlight.value"
                  target="_blank"
                  rel="noopener noreferrer"
                  class="break-all text-neutral-950 underline underline-offset-2 hover:text-neutral-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-neutral-950 focus-visible:ring-offset-2 dark:text-white dark:hover:text-neutral-200 dark:focus-visible:ring-white"
                >
                  {{ highlight.value }}
                </a>
                <template v-else>{{ highlight.value }}</template>
              </dd>
            </div>
          </dl>
        </section>
      </div>

      <footer
        v-if="view && (view.githubUrl || view.liveUrl)"
        class="flex shrink-0 flex-col gap-2 border-t border-neutral-200 px-4 py-4 sm:flex-row sm:px-5 dark:border-white/15"
      >
        <Button
          v-if="view.githubUrl"
          as="a"
          :glass="false"
          :href="view.githubUrl"
          target="_blank"
          rel="noopener noreferrer"
          :class="secondaryActionClass"
        >
          {{ t("projects.caseStudy.viewGithub") }}
        </Button>
        <Button
          v-if="view.liveUrl"
          as="a"
          :glass="false"
          :href="view.liveUrl"
          :target="liveIsExternal ? '_blank' : undefined"
          :rel="liveIsExternal ? 'noopener noreferrer' : undefined"
          :class="primaryActionClass"
        >
          {{ t("projects.caseStudy.liveDemo") }}
        </Button>
      </footer>
    </SheetContent>
  </Sheet>
</template>
