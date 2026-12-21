<script setup lang="ts">
import BotArchitectureBoard from "~/components/bots/BotArchitectureBoard.vue";
import BotDetailPanel from "~/components/bots/BotDetailPanel.vue";
import { bots } from "~/constants/bots";
import type { BotId } from "~/types/bots";
import { botClusterOf, botNeighbors, getBotById } from "~/utils/bots";
import { useSettings } from "~/composables/settings";

const { t } = useI18n();
const { reducedMotion } = useSettings();

const sectionRef = ref<HTMLElement | null>(null);
useObserver("My Agent Team", sectionRef);

const selectedId = ref<BotId>("chief-of-staff");
const selectedBot = computed(() => getBotById(bots, selectedId.value));
const neighbors = computed(() =>
  botNeighbors(selectedId.value).filter((id) => id !== selectedId.value),
);

const categoryLabel = computed(() => {
  const bot = selectedBot.value;
  if (!bot) return "";
  const cluster = botClusterOf(bot.id);
  if (cluster) return t(`bots.home.clusters.${cluster}`);
  if (bot.id === "persistent-bot-memory") return t("bots.home.memory");
  return t(`bots.filters.${bot.category}`);
});

const selectBot = (id: BotId) => {
  selectedId.value = id;
};
</script>

<template>
  <section
    id="ai-team"
    ref="sectionRef"
    class="relative scroll-mt-5 overflow-visible"
  >
    <div
      class="flex w-full flex-col items-center gap-10 overflow-visible bg-white px-6 py-24 dark:bg-black md:gap-12 md:px-10 md:py-28"
    >
      <div class="mx-auto max-w-3xl text-center">
        <h2
          class="text-balance text-4xl font-semibold tracking-tight text-neutral-950 dark:text-white md:text-6xl"
        >
          {{ t("bots.home.title") }}
        </h2>
        <p
          class="mt-3 text-pretty text-base text-neutral-600 dark:text-neutral-300 md:mt-4 md:text-lg"
        >
          {{ t("bots.home.lead") }}
        </p>
      </div>

      <div
        class="flex w-full max-w-6xl flex-col items-stretch gap-8"
      >
        <BotArchitectureBoard
          :selected-id="selectedId"
          :reduced-motion="reducedMotion"
          @select="selectBot"
        />

        <BotDetailPanel
          v-if="selectedBot"
          class="mx-auto w-full max-w-3xl"
          :bot="selectedBot"
          :category-label="categoryLabel"
          :neighbors="neighbors"
          open-to-architecture
          @select="selectBot"
        />
      </div>
    </div>
  </section>
</template>
