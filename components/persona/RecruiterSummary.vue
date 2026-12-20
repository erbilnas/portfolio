<script lang="ts" setup>
import { CONTACT_EMAIL } from "~/constants/contact";
import { useLocalizedWorkExperiences } from "~/composables/experience/use-localized-experiences";
import { useNavbarNavigation } from "~/composables/navbar";
import { useResumeDrawer } from "~/composables/use-resume-drawer";

const { t } = useI18n();
const { openResumeDrawer } = useResumeDrawer();
const { scrollToSection } = useNavbarNavigation();
const appConfig = useAppConfig();
const experiences = useLocalizedWorkExperiences();

const currentRole = computed(() => experiences.value[0]);
const previousRole = computed(() => experiences.value[1]);

const impactAreas = computed(() => [
  t("persona.recruiterSummary.impactDelivery"),
  t("persona.recruiterSummary.impactPlatforms"),
  t("persona.recruiterSummary.impactArchitecture"),
]);

const linkedinHref = computed(
  () =>
    (appConfig.socialLinks as { linkedin?: string } | undefined)?.linkedin ??
    "",
);

const linkClass =
  "text-[13px] font-medium text-neutral-950 transition-colors hover:text-neutral-600 dark:text-white dark:hover:text-neutral-300";
const jumpClass =
  "text-[13px] text-neutral-500 transition-colors hover:text-neutral-950 dark:text-neutral-400 dark:hover:text-white";
</script>

<template>
  <section
    id="recruiter-summary"
    class="relative z-20 bg-white px-6 py-16 dark:bg-black md:px-10 md:py-20"
    aria-labelledby="recruiter-summary-title"
  >
    <div class="mx-auto flex w-full max-w-2xl flex-col gap-8">
      <div class="flex flex-col gap-2">
        <h2
          id="recruiter-summary-title"
          class="text-2xl font-semibold tracking-tight text-neutral-950 dark:text-white md:text-3xl"
        >
          {{ t("persona.recruiterSummary.title") }}
        </h2>
        <p
          v-if="currentRole"
          class="text-base text-neutral-700 dark:text-neutral-300"
        >
          {{ currentRole.currentPosition }}
          ·
          {{ currentRole.company }}
        </p>
        <p
          v-if="currentRole?.period"
          class="text-sm text-neutral-500 dark:text-neutral-400"
        >
          {{ currentRole.period }}
        </p>
        <p
          v-if="previousRole"
          class="text-sm text-neutral-500 dark:text-neutral-400"
        >
          {{ previousRole.currentPosition }}
          ·
          {{ previousRole.company }}
          ·
          {{ previousRole.period }}
        </p>
      </div>

      <ul class="flex flex-col gap-2">
        <li
          v-for="area in impactAreas"
          :key="area"
          class="text-[15px] leading-relaxed text-neutral-700 dark:text-neutral-300"
        >
          {{ area }}
        </li>
      </ul>

      <div class="flex flex-wrap items-center gap-x-5 gap-y-2">
        <button
          type="button"
          :class="linkClass"
          @click="openResumeDrawer"
        >
          {{ t("nav.resume") }}
        </button>
        <a
          v-if="linkedinHref"
          :href="linkedinHref"
          target="_blank"
          rel="noopener noreferrer"
          :class="linkClass"
        >
          LinkedIn
        </a>
        <a
          :href="`mailto:${CONTACT_EMAIL}`"
          :class="linkClass"
        >
          {{ t("persona.recruiterSummary.contact") }}
        </a>
      </div>

      <div class="flex flex-wrap items-center gap-x-5 gap-y-2">
        <button
          type="button"
          :class="jumpClass"
          @click="scrollToSection('experience')"
        >
          {{ t("nav.experience") }}
        </button>
        <button
          type="button"
          :class="jumpClass"
          @click="scrollToSection('projects')"
        >
          {{ t("nav.projects") }}
        </button>
        <button
          type="button"
          :class="jumpClass"
          @click="scrollToSection('skills')"
        >
          {{ t("nav.skills") }}
        </button>
      </div>
    </div>
  </section>
</template>
