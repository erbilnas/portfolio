<script setup lang="ts">
import BotArchitectureBoard from "~/components/bots/BotArchitectureBoard.vue";
import BotDetailPanel from "~/components/bots/BotDetailPanel.vue";
import { bots } from "~/constants/bots";
import {
  BOT_CATEGORY_IDS,
  BOT_CLUSTER_IDS,
  BOT_FILTER_IDS,
  type BotFilterId,
  type BotId,
  type BotRecord,
} from "~/types/bots";
import {
  BOT_MEMORY_ID,
  botClusterOf,
  botNeighbors,
  botsInCategory,
  botsInCluster,
  filterBots,
  getBotById,
  parseBotRouteQuery,
  resolveSelectedBotId,
} from "~/utils/bots";
import { useSettings } from "~/composables/settings";

const { t } = useI18n();
const { reducedMotion } = useSettings();
const route = useRoute();
const router = useRouter();

const pageTitle = computed(() => t("bots.seoTitle"));
const pageDescription = computed(() => t("bots.seoDescription"));

useSeoMeta({
  title: pageTitle,
  description: pageDescription,
  ogTitle: pageTitle,
  ogDescription: pageDescription,
});

const initialQuery = parseBotRouteQuery(route.query);
const filter = ref<BotFilterId>(initialQuery.filter);
const selectedId = ref<BotId>(
  resolveSelectedBotId(bots, initialQuery.filter, initialQuery.agent) ??
    "chief-of-staff",
);

const visibleBots = computed(() => filterBots(bots, filter.value));
const selectedBot = computed(() => getBotById(bots, selectedId.value));
const neighbors = computed(() =>
  botNeighbors(selectedId.value).filter((id) => id !== selectedId.value),
);
const detailRef = ref<HTMLElement | null>(null);

const categoryLabel = computed(() => {
  const bot = selectedBot.value;
  if (!bot) return "";
  const cluster = botClusterOf(bot.id);
  if (cluster) return t(`bots.home.clusters.${cluster}`);
  if (bot.id === BOT_MEMORY_ID) return t("bots.home.memory");
  return t(`bots.filters.${bot.category}`);
});

const visibleCategories = computed(() =>
  BOT_CATEGORY_IDS.filter((category) =>
    filter.value === "all" ? true : category === filter.value,
  ),
);

const syncQuery = () => {
  const query: Record<string, string> = {};
  if (filter.value !== "all") query.category = filter.value;
  if (selectedId.value) query.agent = selectedId.value;
  void router.replace({ query });
};

const setFilter = (next: BotFilterId) => {
  filter.value = next;
  selectedId.value =
    resolveSelectedBotId(bots, next, selectedId.value) ?? "chief-of-staff";
  syncQuery();
};

const selectBot = async (bot: BotRecord | BotId) => {
  const record = typeof bot === "string" ? getBotById(bots, bot) : bot;
  if (!record) return;
  if (filter.value !== "all" && record.category !== filter.value) {
    filter.value = "all";
  }
  selectedId.value = record.id;
  syncQuery();
  if (
    typeof window !== "undefined" &&
    window.matchMedia("(max-width: 1023px)").matches
  ) {
    await nextTick();
    detailRef.value?.scrollIntoView({ behavior: "smooth", block: "start" });
  }
};

watch(
  () => route.query,
  (query) => {
    const parsed = parseBotRouteQuery(query);
    filter.value = parsed.filter;
    selectedId.value =
      resolveSelectedBotId(
        bots,
        parsed.filter,
        parsed.agent ?? selectedId.value,
      ) ?? "chief-of-staff";
  },
);

const agentName = (id: BotId) => t(`bots.agents.${id}.name`);
const agentRole = (id: BotId) => t(`bots.agents.${id}.role`);

const clusterCards = computed(() => {
  if (filter.value === "all") {
    return BOT_CLUSTER_IDS.map((cluster) => ({
      id: cluster,
      label: t(`bots.home.clusters.${cluster}`),
      members: botsInCluster(cluster)
        .map((id) => getBotById(bots, id))
        .filter((bot): bot is BotRecord => Boolean(bot)),
    }));
  }

  return visibleCategories.value
    .filter((category) => category !== "leadership")
    .map((category) => ({
      id: category,
      label: t(`bots.filters.${category}`),
      members: botsInCategory(visibleBots.value, category),
    }));
});
</script>

<template>
  <div class="min-h-dvh bg-white text-neutral-950 dark:bg-black dark:text-white">
    <div
      class="mx-auto flex w-full max-w-6xl flex-col px-6 pb-40 pt-24 md:px-8 md:pt-28"
    >
      <NuxtLink
        to="/"
        class="mb-8 inline-flex min-h-11 w-fit items-center text-sm text-neutral-700 transition-colors hover:text-neutral-950 dark:text-neutral-200 dark:hover:text-white"
      >
        {{ t("bots.backHome") }}
      </NuxtLink>

      <header class="max-w-3xl">
        <h1 class="text-5xl font-semibold tracking-tight md:text-6xl">
          {{ t("bots.title") }}
        </h1>
        <p class="mt-5 max-w-2xl text-lg text-neutral-700 dark:text-neutral-200">
          {{ t("bots.lead") }}
        </p>
      </header>

      <div
        class="mt-10 flex max-w-full flex-wrap gap-1"
        role="tablist"
        :aria-label="t('bots.filterLabel')"
      >
        <button
          v-for="item in BOT_FILTER_IDS"
          :id="`bots-filter-${item}`"
          :key="item"
          type="button"
          role="tab"
          :aria-selected="filter === item"
          class="shrink-0 rounded-[12px] px-3.5 py-2 text-[13px] transition-colors duration-150 ease-out focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-neutral-400 focus-visible:ring-offset-2 focus-visible:ring-offset-white dark:focus-visible:ring-neutral-500 dark:focus-visible:ring-offset-black"
          :class="
            filter === item
              ? 'bg-neutral-950/[0.08] font-medium text-neutral-950 dark:bg-white/[0.12] dark:text-white'
              : 'text-neutral-600 hover:bg-neutral-950/[0.04] hover:text-neutral-800 dark:text-neutral-300 dark:hover:bg-white/[0.06] dark:hover:text-neutral-100'
          "
          @click="setFilter(item)"
        >
          {{ t(`bots.filters.${item}`) }}
        </button>
      </div>

      <section
        class="mt-12 flex flex-col items-stretch gap-8"
        :aria-label="t('bots.home.diagramLabel')"
      >
        <BotArchitectureBoard
          :selected-id="selectedId"
          :reduced-motion="reducedMotion"
          @select="selectBot"
        />
        <div
          v-if="selectedBot"
          ref="detailRef"
          class="scroll-mt-24 w-full"
        >
          <BotDetailPanel
            :bot="selectedBot"
            :category-label="categoryLabel"
            :neighbors="neighbors"
            show-process
            @select="selectBot"
          />
        </div>
      </section>

      <section class="mt-16" :aria-label="t('bots.orgLabel')">
        <h2 class="text-2xl font-semibold tracking-tight">
          {{ t("bots.orgLabel") }}
        </h2>

        <div
          v-if="visibleCategories.includes('leadership')"
          class="mt-8 grid gap-3 sm:grid-cols-2"
        >
          <button
            v-for="bot in botsInCategory(bots, 'leadership')"
            :key="bot.id"
            type="button"
            class="bots-card text-left"
            :class="selectedId === bot.id ? 'bots-card-selected bg-neutral-950 text-white dark:bg-white dark:text-neutral-950' : 'bg-neutral-50 text-neutral-950 hover:bg-neutral-100 dark:bg-neutral-900 dark:text-white dark:hover:bg-neutral-800'"
            :aria-pressed="selectedId === bot.id"
            :data-bot-id="bot.id"
            @click="selectBot(bot)"
          >
            <span class="bots-card-kicker text-neutral-600 dark:text-neutral-300">{{ t("bots.filters.leadership") }}</span>
            <span class="bots-card-name">{{ agentName(bot.id) }}</span>
            <span class="bots-card-role text-neutral-600 dark:text-neutral-300">{{ agentRole(bot.id) }}</span>
          </button>
        </div>

        <div class="mt-8 grid gap-5 sm:grid-cols-2 xl:grid-cols-4">
          <div
            v-for="cluster in clusterCards"
            :key="cluster.id"
            class="min-w-0"
          >
            <p class="text-sm text-neutral-600 dark:text-neutral-300">
              {{ cluster.label }}
            </p>
            <ul class="mt-3 space-y-2.5">
              <li v-for="bot in cluster.members" :key="bot.id">
                <button
                  type="button"
                  class="bots-card w-full text-left"
                  :class="selectedId === bot.id ? 'bots-card-selected bg-neutral-950 text-white dark:bg-white dark:text-neutral-950' : 'bg-neutral-50 text-neutral-950 hover:bg-neutral-100 dark:bg-neutral-900 dark:text-white dark:hover:bg-neutral-800'"
                  :aria-pressed="selectedId === bot.id"
                  :data-bot-id="bot.id"
                  @click="selectBot(bot)"
                >
                  <span class="bots-card-kicker text-neutral-600 dark:text-neutral-300">{{ agentRole(bot.id) }}</span>
                  <span class="bots-card-name">{{ agentName(bot.id) }}</span>
                </button>
              </li>
            </ul>
          </div>
        </div>

        <button
          v-if="visibleBots.some((bot) => bot.id === BOT_MEMORY_ID)"
          type="button"
          class="bots-card mt-5 w-full text-left sm:max-w-md"
          :class="selectedId === BOT_MEMORY_ID ? 'bots-card-selected bg-neutral-950 text-white dark:bg-white dark:text-neutral-950' : 'bg-neutral-50 text-neutral-950 hover:bg-neutral-100 dark:bg-neutral-900 dark:text-white dark:hover:bg-neutral-800'"
          :aria-pressed="selectedId === BOT_MEMORY_ID"
          data-bot-id="persistent-bot-memory"
          @click="selectBot(BOT_MEMORY_ID)"
        >
          <span class="bots-card-kicker text-neutral-600 dark:text-neutral-300">{{ t("bots.home.memory") }}</span>
          <span class="bots-card-name">{{ agentName(BOT_MEMORY_ID) }}</span>
          <span class="bots-card-role text-neutral-600 dark:text-neutral-300">{{ agentRole(BOT_MEMORY_ID) }}</span>
        </button>
      </section>
    </div>
  </div>
</template>

<style scoped>
.bots-card {
  display: flex;
  min-height: 4.5rem;
  flex-direction: column;
  justify-content: center;
  gap: 0.15rem;
  padding: 0.9rem 1rem;
  border-radius: 16px;
  transition: background-color 140ms ease, color 140ms ease;
}

.bots-card:focus-visible {
  outline: none;
  box-shadow: 0 0 0 2px #a3a3a3;
}

.bots-card-kicker {
  font-size: 12px;
}

.bots-card-name {
  font-size: 1.02rem;
  letter-spacing: -0.02em;
  font-weight: 600;
}

.bots-card-role {
  font-size: 0.86rem;
}

.bots-card-selected .bots-card-kicker,
.bots-card-selected .bots-card-role {
  color: inherit;
  opacity: 0.78;
}
</style>

<style>
html[data-secret-theme="retro-crt"] .bots-card {
  background: hsl(var(--card));
  color: hsl(var(--foreground));
}

html[data-secret-theme="retro-crt"] .bots-card-kicker,
html[data-secret-theme="retro-crt"] .bots-card-role {
  color: hsl(var(--muted-foreground));
}

html[data-secret-theme="retro-crt"] .bots-card-selected {
  background: hsl(var(--primary));
  color: hsl(var(--primary-foreground));
}
</style>
