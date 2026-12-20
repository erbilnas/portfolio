<script setup lang="ts">
import LiveSkyIndicator from "~/components/now/LiveSkyIndicator.vue";
import { useCurrentVibesData } from "~/composables/current-vibes";
import { useIstanbulClock } from "~/composables/use-istanbul-clock";
import {
  githubNowActivity,
  httpHref,
  pickLiveStatus,
  validBlogPost,
  validGameDetails,
  validGithubStats,
  validMusicPlayer,
  validReadingBook,
} from "~/utils/now-status";

const { t } = useI18n();
const { clock, dateLabel } = useIstanbulClock();
const {
  gameData,
  blogData,
  musicData,
  githubData,
  traktData,
  readingData,
} = useCurrentVibesData();

const feedsReady = ref(false);
onMounted(() => {
  feedsReady.value = true;
});

const pageTitle = computed(() => t("now.seoTitle"));
const pageDescription = computed(() => t("now.seoDescription"));

useSeoMeta({
  title: pageTitle,
  description: pageDescription,
  ogTitle: pageTitle,
  ogDescription: pageDescription,
});

const music = computed(() => validMusicPlayer(musicData.value));
const game = computed(() => validGameDetails(gameData.value));
const reading = computed(() => validReadingBook(readingData.value));
const blog = computed(() => validBlogPost(blogData.value));
const github = computed(() => validGithubStats(githubData.value));
const githubActivity = computed(() => githubNowActivity(github.value));

const status = computed(() =>
  pickLiveStatus({
    music: music.value,
    game: game.value,
    reading: reading.value,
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
      return t("now.location");
    default: {
      const exhaustive: never = status.value.kind;
      return exhaustive;
    }
  }
});

const gameEntry = computed(() => {
  const details = game.value;
  if (!details) return null;
  if (details.playing?.title) {
    return {
      category: t("currentVibes.cards.game.currentlyPlaying"),
      title: details.playing.title,
      detail: details.playing.platform || undefined,
      href: undefined as string | undefined,
    };
  }
  if (details.last_completed?.title) {
    return {
      category: t("currentVibes.cards.game.recentlyCompleted"),
      title: details.last_completed.title,
      detail: details.last_completed.platform || undefined,
      href: undefined as string | undefined,
    };
  }
  return null;
});

const musicEntry = computed(() => {
  const player = music.value?.player;
  if (!player?.name) return null;
  return {
    category: player.is_playing
      ? t("currentVibes.cards.music.listeningTo")
      : t("currentVibes.cards.music.lastPlayed"),
    title: player.name,
    detail: player.artist || undefined,
    href: httpHref(player.url),
  };
});

const readingEntry = computed(() => {
  const book = reading.value;
  if (!book) return null;
  return {
    category:
      book.status === "finished"
        ? t("currentVibes.cards.reading.recentlyFinished")
        : t("currentVibes.cards.reading.currentlyReading"),
    title: book.title,
    detail: book.author || undefined,
    href: httpHref(book.link),
  };
});

const traktEntry = computed(() => {
  const item = traktData.value;
  if (!item?.title) return null;
  return {
    category: t("currentVibes.cards.trakt.lastWatched"),
    title: item.title,
    detail: item.subtitle || undefined,
    href: undefined as string | undefined,
  };
});

const writingEntry = computed(() => {
  const post = blog.value;
  if (!post) return null;
  return {
    category: t("currentVibes.cards.blog.latestPost"),
    title: post.title,
    detail: undefined as string | undefined,
    href: httpHref(post.link),
  };
});

const githubEntry = computed(() => {
  const activity = githubActivity.value;
  if (!activity) return null;
  const title = activity.repo || t("currentVibes.cards.github.title");
  let detail: string | undefined;
  if (activity.monthLabel && activity.monthCount) {
    detail = t("now.githubMonth", {
      count: activity.monthCount,
      month: activity.monthLabel,
    });
  } else if (activity.commits && activity.year) {
    detail = t("now.githubCommits", {
      count: activity.commits,
      year: activity.year,
    });
  }
  return {
    category: t("currentVibes.tabs.github"),
    title,
    detail,
    href: httpHref(activity.repoUrl),
  };
});

const feeds = computed(() => {
  return [
    githubEntry.value,
    musicEntry.value,
    gameEntry.value,
    readingEntry.value,
    traktEntry.value,
    writingEntry.value,
  ].filter((entry): entry is NonNullable<typeof entry> => Boolean(entry));
});

const clockLabel = computed(() => clock.value || t("now.clockPending"));
</script>

<template>
  <div class="min-h-dvh bg-white text-neutral-950 dark:bg-black dark:text-white">
    <div
      class="mx-auto flex w-full max-w-2xl flex-col px-6 pb-32 pt-24 md:px-8 md:pt-28"
    >
      <NuxtLink
        to="/"
        class="mb-10 w-fit text-sm text-neutral-500 transition-colors hover:text-neutral-950 dark:text-neutral-400 dark:hover:text-white"
      >
        {{ t("now.backHome") }}
      </NuxtLink>

      <p class="text-sm text-neutral-500 dark:text-neutral-400">
        {{ t("now.location") }}
      </p>
      <h1 class="mt-3 text-5xl font-semibold tracking-tight md:text-6xl">
        {{ t("now.title") }}
      </h1>

      <p
        class="mt-6 font-medium tabular-nums tracking-tight text-4xl md:text-5xl"
      >
        {{ clockLabel }}
      </p>
      <p class="mt-2 text-sm text-neutral-500 dark:text-neutral-400">
        <span>{{ t("now.timezone") }}</span>
        <span v-if="dateLabel"> · {{ dateLabel }}</span>
      </p>
      <LiveSkyIndicator class="mt-2" />

      <p
        v-if="status.title"
        class="mt-8 text-lg text-neutral-700 dark:text-neutral-200"
      >
        <span class="text-neutral-500 dark:text-neutral-400">{{
          statusLabel
        }}</span>
        {{ " " }}{{ status.title }}
      </p>

      <ul
        v-if="feeds.length"
        class="mt-12 divide-y divide-neutral-200 dark:divide-neutral-800"
      >
        <li
          v-for="feed in feeds"
          :key="feed.category + feed.title"
          class="py-5"
        >
          <p class="text-sm text-neutral-500 dark:text-neutral-400">
            {{ feed.category }}
          </p>
          <component
            :is="feed.href ? 'a' : 'p'"
            :href="feed.href"
            :target="feed.href ? '_blank' : undefined"
            :rel="feed.href ? 'noopener noreferrer' : undefined"
            class="mt-1 block text-xl font-medium tracking-tight"
            :class="
              feed.href
                ? 'hover:text-neutral-600 dark:hover:text-neutral-300'
                : ''
            "
          >
            {{ feed.title }}
          </component>
          <p
            v-if="feed.detail"
            class="mt-1 text-sm text-neutral-500 dark:text-neutral-400"
          >
            {{ feed.detail }}
          </p>
        </li>
      </ul>

      <p
        v-else-if="feedsReady"
        class="mt-12 text-sm text-neutral-500 dark:text-neutral-400"
      >
        {{ t("now.empty") }}
      </p>
    </div>
  </div>
</template>
