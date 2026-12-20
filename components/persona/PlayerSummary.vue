<script lang="ts" setup>
import { sponsoredApps } from "~/constants/sponsored-apps";
import { useLocalizedEducationList } from "~/composables/experience/use-localized-experiences";
import { useNavbarNavigation } from "~/composables/navbar";
import { useCurrentVibesData } from "~/composables/current-vibes";
import { useVibeQuery } from "~/composables/current-vibes/vibe-query";
import type { GoodreadsBook, SingleGameDetail } from "~/types/current-vibes";

const GAME_APP_IDS = [
  "farkle",
  "mybestgame",
  "crossingRhine",
  "spaceflash",
] as const;

const { t, te } = useI18n();
const { scrollToSection } = useNavbarNavigation();
const { setVibe } = useVibeQuery();
const appConfig = useAppConfig();
const { cards } = useCurrentVibesData();
const educationList = useLocalizedEducationList();

const education = computed(() => educationList.value[0]);

const shippedGames = computed(() =>
  GAME_APP_IDS.flatMap((id) => {
    const app = sponsoredApps.find((item) => item.id === id);
    if (!app) return [];
    const nameKey = `projects.apps.${id}.name`;
    return [
      {
        id,
        href: app.url,
        name: te(nameKey) ? t(nameKey) : id,
      },
    ];
  }),
);

const playingTitle = computed(() => {
  const gameCard = cards.value.find((card) => card.type === "game");
  const data = gameCard?.data as SingleGameDetail | undefined;
  return data?.title ?? "";
});

const readingTitle = computed(() => {
  const readingCard = cards.value.find((card) => card.type === "reading");
  const data = readingCard?.data as GoodreadsBook | undefined;
  return data?.title ?? "";
});

const goodreadsHref = computed(
  () =>
    (appConfig.socialLinks as { goodreads?: string } | undefined)?.goodreads ??
    "",
);
const steamHref = computed(
  () => (appConfig.socialLinks as { steam?: string } | undefined)?.steam ?? "",
);

const openVibes = (kind: "game" | "reading") => {
  scrollToSection("current-vibes", () => {
    void setVibe(kind);
  });
};

const linkClass =
  "text-[13px] font-medium text-neutral-950 transition-colors hover:text-neutral-600 dark:text-white dark:hover:text-neutral-300";
</script>

<template>
  <section
    id="player-summary"
    class="relative z-20 bg-white px-6 py-16 dark:bg-black md:px-10 md:py-20"
    aria-labelledby="player-summary-title"
  >
    <div class="mx-auto flex w-full max-w-2xl flex-col gap-8">
      <div class="flex flex-col gap-2">
        <h2
          id="player-summary-title"
          class="text-2xl font-semibold tracking-tight text-neutral-950 dark:text-white md:text-3xl"
        >
          {{ t("persona.playerSummary.title") }}
        </h2>
        <p
          v-if="education"
          class="text-base text-neutral-700 dark:text-neutral-300"
        >
          {{ education.degree }}
          ·
          {{ education.description }}
        </p>
        <p
          v-if="education"
          class="text-sm text-neutral-500 dark:text-neutral-400"
        >
          {{ education.school }}
          ·
          {{ education.year }}
        </p>
      </div>

      <ClientOnly>
        <div
          v-if="playingTitle || readingTitle"
          class="flex flex-col gap-1.5"
        >
          <p
            v-if="playingTitle"
            class="text-[15px] text-neutral-700 dark:text-neutral-300"
          >
            {{ t("currentVibes.cards.game.currentlyPlaying") }}
            ·
            {{ playingTitle }}
          </p>
          <p
            v-if="readingTitle"
            class="text-[15px] text-neutral-700 dark:text-neutral-300"
          >
            {{ t("currentVibes.cards.reading.currentlyReading") }}
            ·
            {{ readingTitle }}
          </p>
        </div>
      </ClientOnly>

      <ul
        v-if="shippedGames.length"
        class="flex flex-col gap-2"
      >
        <li
          v-for="game in shippedGames"
          :key="game.id"
        >
          <a
            :href="game.href"
            target="_blank"
            rel="noopener noreferrer"
            :class="linkClass"
          >
            {{ game.name }}
          </a>
        </li>
      </ul>

      <div class="flex flex-wrap items-center gap-x-5 gap-y-2">
        <button
          type="button"
          :class="linkClass"
          @click="openVibes('game')"
        >
          {{ t("currentVibes.tabs.game") }}
        </button>
        <button
          type="button"
          :class="linkClass"
          @click="openVibes('reading')"
        >
          {{ t("currentVibes.tabs.reading") }}
        </button>
        <a
          v-if="goodreadsHref"
          :href="goodreadsHref"
          target="_blank"
          rel="noopener noreferrer"
          :class="linkClass"
        >
          Goodreads
        </a>
        <a
          v-if="steamHref"
          :href="steamHref"
          target="_blank"
          rel="noopener noreferrer"
          :class="linkClass"
        >
          Steam
        </a>
      </div>
    </div>
  </section>
</template>
