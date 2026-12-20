<script setup lang="ts">
import { bots } from "~/constants/bots";
import {
  BOT_CATEGORY_IDS,
  BOT_FILTER_IDS,
  type BotFilterId,
  type BotId,
  type BotRecord,
} from "~/types/bots";
import {
  botsInCategory,
  filterBots,
  getBotById,
  parseBotRouteQuery,
  resolveSelectedBotId,
} from "~/utils/bots";

const { t } = useI18n();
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
const selectedId = ref<BotId | null>(
  resolveSelectedBotId(bots, initialQuery.filter, initialQuery.agent),
);

const visibleBots = computed(() => filterBots(bots, filter.value));
const selectedBot = computed(() => getBotById(bots, selectedId.value));
const detailRef = ref<HTMLElement | null>(null);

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
  selectedId.value = resolveSelectedBotId(bots, next, selectedId.value);
  syncQuery();
};

const selectBot = async (bot: BotRecord) => {
  if (filter.value !== "all" && bot.category !== filter.value) {
    filter.value = "all";
  }
  selectedId.value = bot.id;
  syncQuery();
  if (typeof window !== "undefined" && window.matchMedia("(max-width: 1023px)").matches) {
    await nextTick();
    detailRef.value?.scrollIntoView({ behavior: "smooth", block: "start" });
  }
};

watch(
  () => route.query,
  (query) => {
    const parsed = parseBotRouteQuery(query);
    filter.value = parsed.filter;
    selectedId.value = resolveSelectedBotId(
      bots,
      parsed.filter,
      parsed.agent ?? selectedId.value,
    );
  },
);

const agentName = (id: BotId) => t(`bots.agents.${id}.name`);
const agentRole = (id: BotId) => t(`bots.agents.${id}.role`);
const agentResponsibility = (id: BotId) => t(`bots.agents.${id}.responsibility`);
</script>

<template>
  <div class="min-h-dvh bg-white text-neutral-950 dark:bg-black dark:text-white">
    <div
      class="mx-auto flex w-full max-w-5xl flex-col px-6 pb-40 pt-24 md:px-8 md:pt-28"
    >
      <NuxtLink
        to="/"
        class="mb-10 w-fit text-sm text-neutral-500 transition-colors hover:text-neutral-950 dark:text-neutral-400 dark:hover:text-white"
      >
        {{ t("bots.backHome") }}
      </NuxtLink>

      <h1 class="text-5xl font-semibold tracking-tight md:text-6xl">
        {{ t("bots.title") }}
      </h1>
      <p class="mt-5 max-w-2xl text-lg text-neutral-600 dark:text-neutral-300">
        {{ t("bots.lead") }}
      </p>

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
              : 'text-neutral-500 hover:bg-neutral-950/[0.04] hover:text-neutral-800 dark:text-neutral-400 dark:hover:bg-white/[0.06] dark:hover:text-neutral-100'
          "
          @click="setFilter(item)"
        >
          {{ t(`bots.filters.${item}`) }}
        </button>
      </div>

      <section class="mt-14" :aria-label="t('bots.orgLabel')">
        <h2 class="text-sm text-neutral-500 dark:text-neutral-400">
          {{ t("bots.orgLabel") }}
        </h2>

        <div class="mt-6 flex flex-col items-stretch gap-8">
          <div
            v-if="visibleCategories.includes('leadership')"
            class="flex flex-col items-center gap-5 text-center"
          >
            <button
              v-for="bot in botsInCategory(bots, 'leadership')"
              :key="bot.id"
              type="button"
              class="min-w-[12rem] px-3 py-1 text-center transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-neutral-400 dark:focus-visible:ring-neutral-500"
              :aria-pressed="selectedId === bot.id"
              @click="selectBot(bot)"
            >
              <span
                class="block text-lg font-medium tracking-tight"
                :class="
                  selectedId === bot.id
                    ? 'text-neutral-950 dark:text-white'
                    : 'text-neutral-600 dark:text-neutral-300'
                "
              >
                {{ agentName(bot.id) }}
              </span>
              <span class="mt-1 block text-sm text-neutral-500 dark:text-neutral-400">
                {{ agentRole(bot.id) }}
              </span>
            </button>
          </div>

          <div
            class="grid gap-8 sm:grid-cols-2 lg:grid-cols-4"
          >
            <div
              v-for="category in visibleCategories.filter((id) => id !== 'leadership')"
              :key="category"
            >
              <p class="text-sm text-neutral-500 dark:text-neutral-400">
                {{ t(`bots.filters.${category}`) }}
              </p>
              <ul class="mt-3 space-y-1">
                <li
                  v-for="bot in botsInCategory(visibleBots, category)"
                  :key="bot.id"
                >
                  <button
                    type="button"
                    class="w-full py-1.5 text-left text-[15px] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-neutral-400 dark:focus-visible:ring-neutral-500"
                    :class="
                      selectedId === bot.id
                        ? 'font-medium text-neutral-950 dark:text-white'
                        : 'text-neutral-600 hover:text-neutral-950 dark:text-neutral-300 dark:hover:text-white'
                    "
                    :aria-pressed="selectedId === bot.id"
                    @click="selectBot(bot)"
                  >
                    {{ agentName(bot.id) }}
                  </button>
                </li>
              </ul>
            </div>
          </div>
        </div>
      </section>

      <div class="mt-16 grid gap-12 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)]">
        <section :aria-label="t('bots.agentsLabel')">
          <h2 class="text-sm text-neutral-500 dark:text-neutral-400">
            {{ t("bots.agentsLabel") }}
          </h2>
          <ul class="mt-4 divide-y divide-neutral-200 dark:divide-neutral-800">
            <li v-for="bot in visibleBots" :key="bot.id">
              <button
                type="button"
                class="flex w-full flex-col items-start py-4 text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-neutral-400 dark:focus-visible:ring-neutral-500"
                :aria-pressed="selectedId === bot.id"
                :data-bot-id="bot.id"
                @click="selectBot(bot)"
              >
                <span
                  class="text-lg tracking-tight"
                  :class="
                    selectedId === bot.id
                      ? 'font-medium text-neutral-950 dark:text-white'
                      : 'text-neutral-700 dark:text-neutral-200'
                  "
                >
                  {{ agentName(bot.id) }}
                </span>
                <span class="mt-1 text-sm text-neutral-500 dark:text-neutral-400">
                  {{ agentRole(bot.id) }}
                </span>
              </button>
            </li>
          </ul>
        </section>

        <section
          v-if="selectedBot"
          ref="detailRef"
          class="scroll-mt-24 lg:sticky lg:top-24 lg:self-start"
          :aria-label="agentName(selectedBot.id)"
          data-bot-detail
        >
          <p class="text-sm text-neutral-500 dark:text-neutral-400">
            {{ t(`bots.filters.${selectedBot.category}`) }}
          </p>
          <h2 class="mt-2 text-3xl font-semibold tracking-tight">
            {{ agentName(selectedBot.id) }}
          </h2>
          <p class="mt-2 text-neutral-600 dark:text-neutral-300">
            {{ agentRole(selectedBot.id) }}
          </p>

          <div class="mt-8">
            <h3 class="text-sm text-neutral-500 dark:text-neutral-400">
              {{ t("bots.detail.responsibility") }}
            </h3>
            <p class="mt-2 text-[17px] leading-relaxed text-neutral-800 dark:text-neutral-100">
              {{ agentResponsibility(selectedBot.id) }}
            </p>
          </div>

          <div class="mt-8">
            <h3 class="text-sm text-neutral-500 dark:text-neutral-400">
              {{ t("bots.detail.handoff") }}
            </h3>
            <ol class="mt-3 space-y-2">
              <li
                v-for="(step, index) in selectedBot.handoff"
                :key="`${selectedBot.id}-${step}`"
                class="flex gap-3 text-[15px] text-neutral-800 dark:text-neutral-100"
              >
                <span class="w-5 shrink-0 tabular-nums text-neutral-400 dark:text-neutral-500">
                  {{ index + 1 }}
                </span>
                <span>{{ t(`bots.steps.${step}`) }}</span>
              </li>
            </ol>
          </div>

          <div class="mt-8">
            <h3 class="text-sm text-neutral-500 dark:text-neutral-400">
              {{ t("bots.detail.guardrails") }}
            </h3>
            <ul class="mt-3 space-y-2">
              <li
                v-for="guardrail in selectedBot.guardrails"
                :key="`${selectedBot.id}-${guardrail}`"
                class="text-[15px] leading-relaxed text-neutral-800 dark:text-neutral-100"
              >
                {{ t(`bots.guardrails.${guardrail}`) }}
              </li>
            </ul>
          </div>
        </section>
      </div>
    </div>
  </div>
</template>
