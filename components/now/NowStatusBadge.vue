<script setup lang="ts">
import WebglLiquidGlass from "@/components/ui/liquid-glass/WebglLiquidGlass.vue";
import { useCurrentVibesData } from "~/composables/current-vibes";
import { useIstanbulClock } from "~/composables/use-istanbul-clock";
import {
  pickLiveStatus,
  validGameDetails,
  validMusicPlayer,
  validReadingBook,
} from "~/utils/now-status";

const { t } = useI18n();
const { clock } = useIstanbulClock();
const { gameData, musicData, readingData, traktData } = useCurrentVibesData();

const status = computed(() =>
  pickLiveStatus({
    music: validMusicPlayer(musicData.value),
    game: validGameDetails(gameData.value),
    reading: validReadingBook(readingData.value),
    trakt: traktData.value,
  }),
);

const statusLabel = computed(() => {
  switch (status.value.kind) {
    case "listening":
      return t("now.status.listening");
    case "playing":
      return t("now.status.playing");
    case "reading":
      return t("now.status.reading");
    case "watching":
      return t("now.status.watching");
    case "lastPlayed":
      return t("now.status.lastPlayed");
    case "idle":
      return t("now.locationShort");
    default: {
      const exhaustive: never = status.value.kind;
      return exhaustive;
    }
  }
});

const clockLabel = computed(() => clock.value || t("now.clockPending"));

const ariaLabel = computed(() => {
  const time = `${t("now.timezone")} ${clockLabel.value}`;
  if (status.value.title) {
    return `${time}. ${statusLabel.value}: ${status.value.title}. ${t("now.openNow")}`;
  }
  return `${time}. ${t("now.location")}. ${t("now.openNow")}`;
});
</script>

<template>
  <NuxtLink
    to="/now"
    class="inline-flex max-w-full"
    :aria-label="ariaLabel"
  >
    <WebglLiquidGlass
      layout="inline"
      :radius="18"
      :frost="0.12"
      :border="0.05"
      :blur="8"
      material="clear"
      :tint="0.58"
      :glass-blur="8"
      container-class="max-w-full"
      class="max-w-full"
    >
      <span
        class="inline-flex max-w-[min(100%,22rem)] items-center gap-2 px-3 py-1.5 text-[13px] leading-none text-neutral-700 dark:text-neutral-200"
      >
        <span class="tabular-nums tracking-tight text-neutral-950 dark:text-white">
          {{ clockLabel }}
        </span>
        <span
          class="text-neutral-300 dark:text-neutral-600"
          aria-hidden="true"
        >·</span>
        <span class="truncate">
          <template v-if="status.title">
            {{ statusLabel }}
            <span class="text-neutral-500 dark:text-neutral-400">
              {{ status.title }}
            </span>
          </template>
          <template v-else>
            {{ t("now.locationShort") }}
          </template>
        </span>
      </span>
    </WebglLiquidGlass>
  </NuxtLink>
</template>
