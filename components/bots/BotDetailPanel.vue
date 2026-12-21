<script setup lang="ts">
import type { BotId, BotRecord } from "~/types/bots";

const props = defineProps<{
  bot: BotRecord;
  categoryLabel: string;
  neighbors: BotId[];
  showProcess?: boolean;
  openToArchitecture?: boolean;
}>();

const emit = defineEmits<{
  select: [id: BotId];
}>();

const { t } = useI18n();
</script>

<template>
  <aside
    class="bot-detail w-full text-left"
    data-bot-detail
    :aria-label="t(`bots.agents.${bot.id}.name`)"
  >
    <p class="text-[13px] text-neutral-600 dark:text-neutral-300">
      {{ categoryLabel }}
    </p>
    <h3
      class="mt-2 text-2xl font-semibold tracking-tight text-neutral-950 dark:text-white md:text-3xl"
    >
      {{ t(`bots.agents.${bot.id}.name`) }}
    </h3>
    <p class="mt-1 text-[15px] text-neutral-700 dark:text-neutral-200">
      {{ t(`bots.agents.${bot.id}.role`) }}
    </p>
    <p
      class="mt-5 text-[16px] leading-relaxed text-neutral-800 dark:text-neutral-100 md:text-[17px]"
    >
      {{ t(`bots.agents.${bot.id}.responsibility`) }}
    </p>

    <div v-if="neighbors.length" class="mt-6">
      <p class="text-[13px] text-neutral-600 dark:text-neutral-300">
        {{ t("bots.home.peers") }}
      </p>
      <ul class="mt-3 flex flex-wrap gap-2">
        <li v-for="peer in neighbors" :key="peer">
          <button
            type="button"
            class="min-h-9 rounded-full bg-neutral-950/[0.06] px-3 py-1.5 text-[13px] text-neutral-800 transition-colors hover:bg-neutral-950/[0.1] hover:text-neutral-950 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-neutral-400 dark:bg-white/[0.08] dark:text-neutral-100 dark:hover:bg-white/[0.14] dark:hover:text-white dark:focus-visible:ring-neutral-500"
            @click="emit('select', peer)"
          >
            {{ t(`bots.agents.${peer}.name`) }}
          </button>
        </li>
      </ul>
    </div>

    <div v-if="showProcess" class="mt-8">
      <h4 class="text-[13px] text-neutral-600 dark:text-neutral-300">
        {{ t("bots.detail.handoff") }}
      </h4>
      <ol class="mt-3 space-y-2">
        <li
          v-for="(step, index) in bot.handoff"
          :key="`${bot.id}-${step}`"
          class="flex gap-3 text-[15px] text-neutral-800 dark:text-neutral-100"
        >
          <span class="w-5 shrink-0 tabular-nums text-neutral-500 dark:text-neutral-400">
            {{ index + 1 }}
          </span>
          <span>{{ t(`bots.steps.${step}`) }}</span>
        </li>
      </ol>
    </div>

    <div v-if="showProcess" class="mt-8">
      <h4 class="text-[13px] text-neutral-600 dark:text-neutral-300">
        {{ t("bots.detail.guardrails") }}
      </h4>
      <ul class="mt-3 space-y-2">
        <li
          v-for="guardrail in bot.guardrails"
          :key="`${bot.id}-${guardrail}`"
          class="text-[15px] leading-relaxed text-neutral-800 dark:text-neutral-100"
        >
          {{ t(`bots.guardrails.${guardrail}`) }}
        </li>
      </ul>
    </div>

    <NuxtLink
      v-if="openToArchitecture"
      :to="{ path: '/bots', query: { agent: bot.id } }"
      class="mt-7 inline-flex min-h-11 items-center text-[15px] text-neutral-950 transition-colors hover:text-neutral-600 dark:text-white dark:hover:text-neutral-300"
    >
      {{ t("bots.home.openAgent") }}
    </NuxtLink>
  </aside>
</template>

<style scoped>
.bot-detail {
  padding: 1.25rem 1.2rem 1.35rem;
  border-radius: 18px;
  background: #f6f6f7;
}

:global(.dark) .bot-detail {
  background: #121212;
}

:global(html[data-secret-theme="retro-crt"]) .bot-detail {
  background: hsl(var(--card));
  box-shadow: inset 0 0 0 1px hsl(var(--crt-bezel) / 0.45);
}
</style>
