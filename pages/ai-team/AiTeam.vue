<script setup lang="ts">
import BotArchitectureBoard from "~/components/bots/BotArchitectureBoard.vue";
import { bots } from "~/constants/bots";
import type { BotId } from "~/types/bots";
import { botClusterOf, botNeighbors, getBotById } from "~/utils/bots";
import { useSettings } from "~/composables/settings";

const { t } = useI18n();
const { reducedMotion } = useSettings();

const sectionRef = ref<HTMLElement | null>(null);
useObserver("AI Team", sectionRef);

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
    class="relative scroll-mt-5 overflow-x-clip"
  >
    <div
      class="flex w-full flex-col items-center gap-10 bg-white px-6 py-24 dark:bg-black md:gap-12 md:px-10 md:py-28"
    >
      <div class="mx-auto max-w-3xl text-center">
        <h2
          class="text-balance text-4xl font-semibold tracking-tight text-neutral-950 dark:text-white md:text-6xl"
        >
          {{ t("bots.home.title") }}
        </h2>
        <p
          class="mt-3 text-pretty text-base text-neutral-500 dark:text-neutral-400 md:mt-4 md:text-lg"
        >
          {{ t("bots.home.lead") }}
        </p>
      </div>

      <div
        class="grid w-full max-w-6xl items-start gap-10 lg:grid-cols-[minmax(0,1.35fr)_minmax(16rem,0.75fr)] lg:gap-12"
      >
        <BotArchitectureBoard
          :selected-id="selectedId"
          :reduced-motion="reducedMotion"
          @select="selectBot"
        />

        <aside
          v-if="selectedBot"
          class="w-full px-1 text-left lg:sticky lg:top-24"
          data-bot-detail
          :aria-label="t(`bots.agents.${selectedBot.id}.name`)"
        >
          <p class="text-[13px] text-neutral-500 dark:text-neutral-400">
            {{ categoryLabel }}
          </p>
          <h3
            class="mt-2 text-2xl font-semibold tracking-tight text-neutral-950 dark:text-white md:text-3xl"
          >
            {{ t(`bots.agents.${selectedBot.id}.name`) }}
          </h3>
          <p class="mt-1 text-neutral-600 dark:text-neutral-300">
            {{ t(`bots.agents.${selectedBot.id}.role`) }}
          </p>
          <p
            class="mt-5 text-[16px] leading-relaxed text-neutral-800 dark:text-neutral-100 md:text-[17px]"
          >
            {{ t(`bots.agents.${selectedBot.id}.responsibility`) }}
          </p>

          <div class="mt-6">
            <p class="text-[13px] text-neutral-500 dark:text-neutral-400">
              {{ t("bots.home.peers") }}
            </p>
            <ul class="mt-2 flex flex-wrap gap-x-4 gap-y-2">
              <li
                v-for="peer in neighbors"
                :key="peer"
              >
                <button
                  type="button"
                  class="text-[14px] text-neutral-700 transition-colors hover:text-neutral-950 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-neutral-400 dark:text-neutral-200 dark:hover:text-white dark:focus-visible:ring-neutral-500"
                  @click="selectBot(peer)"
                >
                  {{ t(`bots.agents.${peer}.name`) }}
                </button>
              </li>
            </ul>
          </div>

          <NuxtLink
            :to="{ path: '/bots', query: { agent: selectedBot.id } }"
            class="mt-7 inline-flex min-h-11 items-center text-[15px] text-neutral-950 transition-colors hover:text-neutral-600 dark:text-white dark:hover:text-neutral-300"
          >
            {{ t("bots.home.openAgent") }}
          </NuxtLink>
        </aside>
      </div>
    </div>
  </section>
</template>
