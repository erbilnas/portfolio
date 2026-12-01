<script setup lang="ts">
import type { MusicSource } from "~/types/current-vibes";

definePageMeta({
  layout: "admin",
  middleware: "admin",
});

const { t } = useI18n();
const { data, refresh } = await useFetch<{ preferredSource: MusicSource }>(
  "/api/admin/music",
);

const preferred = computed(
  () => data.value?.preferredSource ?? "youtube_music",
);
const busy = ref(false);

useSeoMeta({
  robots: "noindex, nofollow",
  title: "Admin · Music",
});

const options: {
  value: MusicSource;
  labelKey: string;
}[] = [
  { value: "youtube_music", labelKey: "admin.music.youtubeMusic" },
  { value: "spotify", labelKey: "admin.music.spotify" },
];

const cookieSteps = ["1", "2", "3", "4"] as const;
const datasyncSteps = ["1", "2", "3", "4"] as const;
const datasyncSnippet = "ytcfg.get('DATASYNC_ID')";

async function setPreferred(source: MusicSource) {
  if (source === preferred.value || busy.value) return;
  busy.value = true;
  try {
    await $fetch("/api/admin/music", {
      method: "PATCH",
      body: { preferredSource: source },
    });
    await refresh();
  } finally {
    busy.value = false;
  }
}
</script>

<template>
  <div class="flex flex-col gap-8">
    <div>
      <h1 class="text-3xl font-semibold tracking-tight">
        {{ t("admin.modules.music") }}
      </h1>
      <p class="mt-2 text-sm font-light text-neutral-500 dark:text-neutral-400">
        {{ t("admin.music.lead") }}
      </p>
    </div>

    <div class="flex flex-col gap-3">
      <p class="text-xs font-medium uppercase tracking-wide text-neutral-500">
        {{ t("admin.music.preferred") }}
      </p>
      <div
        class="inline-grid max-w-md grid-cols-2 gap-0.5 rounded-lg bg-neutral-100 p-0.5 dark:bg-white/[0.06]"
        role="group"
        :aria-label="t('admin.music.preferred')"
      >
        <button
          v-for="option in options"
          :key="option.value"
          type="button"
          class="inline-flex h-10 items-center justify-center rounded-md px-3 text-sm font-medium transition-colors duration-150 ease-out"
          :class="
            preferred === option.value
              ? 'bg-white text-neutral-900 shadow-sm dark:bg-neutral-800 dark:text-neutral-50'
              : 'text-neutral-600 hover:text-neutral-900 dark:text-neutral-400 dark:hover:text-neutral-100'
          "
          :disabled="busy"
          :aria-pressed="preferred === option.value"
          @click="setPreferred(option.value)"
        >
          {{ t(option.labelKey) }}
        </button>
      </div>
      <p class="max-w-lg text-sm text-neutral-500 dark:text-neutral-400">
        {{ t("admin.music.hint") }}
      </p>
    </div>

    <section class="flex max-w-xl flex-col gap-6" aria-labelledby="admin-music-howto">
      <div>
        <h2
          id="admin-music-howto"
          class="text-sm font-medium uppercase tracking-wide text-neutral-500"
        >
          {{ t("admin.music.howto.title") }}
        </h2>
        <p class="mt-2 text-sm text-neutral-500 dark:text-neutral-400">
          {{ t("admin.music.howto.lead") }}
        </p>
      </div>

      <div class="flex flex-col gap-3">
        <h3 class="text-base font-medium text-neutral-900 dark:text-neutral-50">
          {{ t("admin.music.howto.cookieTitle") }}
        </h3>
        <ol
          class="list-decimal space-y-2 pl-5 text-sm text-neutral-600 dark:text-neutral-300"
        >
          <li v-for="step in cookieSteps" :key="`cookie-${step}`">
            {{ t(`admin.music.howto.cookieSteps.${step}`) }}
          </li>
        </ol>
        <code
          class="w-fit rounded-md bg-neutral-100 px-2 py-1 font-mono text-xs text-neutral-800 dark:bg-white/[0.06] dark:text-neutral-200"
        >
          YOUTUBE_MUSIC_COOKIE
        </code>
      </div>

      <div class="flex flex-col gap-3">
        <h3 class="text-base font-medium text-neutral-900 dark:text-neutral-50">
          {{ t("admin.music.howto.datasyncTitle") }}
        </h3>
        <p class="text-sm text-neutral-500 dark:text-neutral-400">
          {{ t("admin.music.howto.datasyncOptional") }}
        </p>
        <ol
          class="list-decimal space-y-2 pl-5 text-sm text-neutral-600 dark:text-neutral-300"
        >
          <li v-for="step in datasyncSteps" :key="`datasync-${step}`">
            {{ t(`admin.music.howto.datasyncSteps.${step}`) }}
          </li>
        </ol>
        <code
          class="w-fit rounded-md bg-neutral-100 px-2 py-1 font-mono text-xs text-neutral-800 dark:bg-white/[0.06] dark:text-neutral-200"
        >
          {{ datasyncSnippet }}
        </code>
        <code
          class="w-fit rounded-md bg-neutral-100 px-2 py-1 font-mono text-xs text-neutral-800 dark:bg-white/[0.06] dark:text-neutral-200"
        >
          YOUTUBE_MUSIC_DATASYNC_ID
        </code>
      </div>

      <p class="text-sm text-neutral-500 dark:text-neutral-400">
        {{ t("admin.music.howto.verify") }}
      </p>
    </section>
  </div>
</template>
