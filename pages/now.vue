<script setup lang="ts">
import LiveSkyIndicator from "~/components/now/LiveSkyIndicator.vue";
import NowFeedCard, {
  type NowFeedCardModel,
} from "~/components/now/NowFeedCard.vue";
import { useCurrentVibesData } from "~/composables/current-vibes";
import { useIstanbulClock } from "~/composables/use-istanbul-clock";
import {
  githubAvatarUrl,
  githubNowActivity,
  githubRepoOpenGraphUrl,
  httpHref,
  pickLiveStatus,
  validBlogPost,
  validGameDetails,
  validGithubStats,
  validMusicPlayer,
  validReadingBook,
} from "~/utils/now-status";
import {
  gameProgressPercent,
  monthActivityBars,
  readingProgressPercent,
} from "~/utils/now-feed";
import { proxiedMediaUrl } from "~/utils/proxied-media-url";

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
  void preloadRouteComponents("/");
  void preloadPayload("/");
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

const coverUrl = (src: string | undefined) => {
  const proxied = proxiedMediaUrl(src || "");
  return proxied || undefined;
};

const gameDetail = (
  platform: string | undefined,
  hours: string | undefined,
) => {
  const parts = [
    platform || undefined,
    hours ? `${hours} ${t("currentVibes.cards.hours")}` : undefined,
  ].filter(Boolean);
  return parts.length ? parts.join(" · ") : undefined;
};

const cards = computed<NowFeedCardModel[]>(() => {
  const next: NowFeedCardModel[] = [];

  const player = music.value?.player;
  if (player?.name) {
    next.push({
      id: "music",
      category: player.is_playing
        ? t("currentVibes.cards.music.listeningTo")
        : t("currentVibes.cards.music.lastPlayed"),
      title: player.name,
      detail: player.artist || undefined,
      href: httpHref(player.url),
      image: coverUrl(player.album?.image),
    });
  }

  const details = game.value;
  if (details?.playing?.title) {
    next.push({
      id: "game",
      category: t("currentVibes.cards.game.currentlyPlaying"),
      title: details.playing.title,
      detail: gameDetail(details.playing.platform, details.playing.progress),
      image: coverUrl(details.playing.image),
      progress: gameProgressPercent(
        details.playing.progress,
        details.playing.completion_time,
      ),
    });
  } else if (details?.last_completed?.title) {
    next.push({
      id: "game",
      category: t("currentVibes.cards.game.recentlyCompleted"),
      title: details.last_completed.title,
      detail: gameDetail(
        details.last_completed.platform,
        details.last_completed.progress,
      ),
      image: coverUrl(details.last_completed.image),
    });
  }

  const book = reading.value;
  if (book) {
    next.push({
      id: "reading",
      category:
        book.status === "finished"
          ? t("currentVibes.cards.reading.recentlyFinished")
          : t("currentVibes.cards.reading.currentlyReading"),
      title: book.title,
      detail: book.author || undefined,
      href: httpHref(book.link),
      image: coverUrl(book.image),
      progress:
        book.status === "reading" ? readingProgressPercent(book) : undefined,
    });
  }

  const watched = traktData.value;
  if (watched?.title) {
    next.push({
      id: "trakt",
      category: t("currentVibes.cards.trakt.lastWatched"),
      title: watched.title,
      detail: watched.subtitle || undefined,
      image: coverUrl(watched.image),
    });
  }

  const post = blog.value;
  if (post) {
    next.push({
      id: "writing",
      category: t("currentVibes.cards.blog.latestPost"),
      title: post.title,
      href: httpHref(post.link),
      image: coverUrl(post.cover),
    });
  }

  const activity = githubActivity.value;
  if (activity) {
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
    next.push({
      id: "github",
      category: t("currentVibes.tabs.github"),
      title,
      detail,
      href: httpHref(activity.repoUrl),
      image:
        githubRepoOpenGraphUrl(activity.repoUrl) ||
        githubAvatarUrl(activity.username || github.value?.username),
      imageFallback: githubAvatarUrl(
        activity.username || github.value?.username,
      ),
      bars: monthActivityBars(github.value?.contributionsByMonth),
    });
  }

  if (next[0]) next[0].featured = true;
  return next;
});

const clockLabel = computed(() => clock.value || t("now.clockPending"));
const statusIsLive = computed(
  () =>
    status.value.kind === "listening" ||
    status.value.kind === "playing" ||
    status.value.kind === "reading",
);
</script>

<template>
  <div
    class="min-h-dvh overflow-x-clip bg-white text-neutral-950 dark:bg-black dark:text-white"
  >
    <div
      class="mx-auto flex w-full max-w-5xl flex-col px-5 pb-40 pt-20 md:px-8 md:pt-12"
    >
      <header
        class="flex flex-col items-start gap-3 border-b border-neutral-200 pb-5 dark:border-neutral-800 sm:flex-row sm:items-center sm:justify-between"
      >
        <NuxtLink
          to="/"
          class="inline-flex h-11 items-center rounded-full bg-neutral-950 px-5 text-sm font-medium text-white transition-colors hover:bg-neutral-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-neutral-400 focus-visible:ring-offset-2 focus-visible:ring-offset-white dark:bg-white dark:text-neutral-950 dark:hover:bg-neutral-200 dark:focus-visible:ring-neutral-500 dark:focus-visible:ring-offset-black"
        >
          {{ t("now.backToHome") }}
        </NuxtLink>
        <p class="inline-flex items-center gap-2 text-sm text-neutral-700 dark:text-neutral-200">
          <svg
            class="size-3.5 shrink-0"
            viewBox="0 0 16 16"
            fill="none"
            aria-hidden="true"
          >
            <path
              d="M8 14s4.5-3.4 4.5-7A4.5 4.5 0 0 0 3.5 7C3.5 10.6 8 14 8 14Z"
              stroke="currentColor"
              stroke-width="1.4"
            />
            <circle
              cx="8"
              cy="7"
              r="1.4"
              fill="currentColor"
            />
          </svg>
          {{ t("now.location") }}
        </p>
      </header>

      <section class="grid gap-8 pt-10 md:grid-cols-[minmax(0,1.2fr)_minmax(16rem,0.8fr)] md:items-end md:gap-12 md:pt-14">
        <div class="min-w-0">
          <p class="text-sm text-neutral-700 dark:text-neutral-200">
            {{ t("now.title") }}
          </p>
          <h1
            class="mt-3 font-medium tabular-nums tracking-tight text-6xl md:text-8xl"
          >
            {{ clockLabel }}
          </h1>
          <p class="mt-3 text-sm text-neutral-700 dark:text-neutral-200">
            <span>{{ t("now.timezone") }}</span>
            <span v-if="dateLabel"> · {{ dateLabel }}</span>
          </p>
        </div>

        <div class="flex min-w-0 flex-col gap-4 md:items-end">
          <LiveSkyIndicator badge />
          <div
            v-if="status.title"
            class="flex max-w-full items-start gap-3"
          >
            <span
              class="mt-1.5 size-2 shrink-0 rounded-full bg-neutral-950 dark:bg-white"
              :class="statusIsLive ? 'now-status-pulse' : ''"
              aria-hidden="true"
            />
            <p class="min-w-0 text-left text-base text-neutral-800 dark:text-neutral-100">
              <span class="text-neutral-700 dark:text-neutral-200">{{
                statusLabel
              }}</span>
              {{ " " }}{{ status.title }}
            </p>
          </div>
          <p
            v-else
            class="text-base text-neutral-700 dark:text-neutral-200"
          >
            {{ t("now.location") }}
          </p>
        </div>
      </section>

      <section
        v-if="cards.length"
        class="mt-12 grid gap-4 md:mt-16 md:grid-cols-2"
      >
        <NowFeedCard
          v-for="card in cards"
          :key="card.id"
          :card="card"
        />
      </section>

      <p
        v-else-if="feedsReady"
        class="mt-12 text-sm text-neutral-700 dark:text-neutral-200"
      >
        {{ t("now.empty") }}
      </p>
    </div>
  </div>
</template>

<style scoped>
.now-status-pulse {
  animation: now-pulse 1.8s ease-in-out infinite;
}

@media (prefers-reduced-motion: reduce) {
  .now-status-pulse {
    animation: none;
  }
}

@keyframes now-pulse {
  0%,
  100% {
    opacity: 1;
  }
  50% {
    opacity: 0.35;
  }
}
</style>
