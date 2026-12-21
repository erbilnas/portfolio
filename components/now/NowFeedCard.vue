<script setup lang="ts">
export interface NowFeedCardModel {
  id: string;
  category: string;
  title: string;
  detail?: string;
  href?: string;
  image?: string;
  imageFallback?: string;
  imageFit?: "cover" | "contain";
  progress?: number;
  bars?: { label: string; count: number; ratio: number }[];
  featured?: boolean;
}

const props = defineProps<{
  card: NowFeedCardModel;
}>();

const imageFailed = ref(false);
const imageSrc = ref(props.card.image);

watch(
  () => [props.card.image, props.card.imageFallback] as const,
  ([image]) => {
    imageFailed.value = false;
    imageSrc.value = image;
  },
);

const showImage = computed(
  () => Boolean(imageSrc.value) && !imageFailed.value,
);

const containImage = computed(
  () =>
    props.card.imageFit === "contain" && imageSrc.value === props.card.image,
);

const featuredLayout = computed(
  () => Boolean(props.card.featured) && !containImage.value,
);

const onImageError = () => {
  const fallback = props.card.imageFallback;
  if (fallback && imageSrc.value !== fallback) {
    imageSrc.value = fallback;
    return;
  }
  imageFailed.value = true;
};
</script>

<template>
  <component
    :is="card.href ? 'a' : 'article'"
    :href="card.href"
    :target="card.href ? '_blank' : undefined"
    :rel="card.href ? 'noopener noreferrer' : undefined"
    class="group flex min-w-0 flex-col overflow-hidden rounded-[1.35rem] bg-neutral-50 text-neutral-950 dark:bg-neutral-900 dark:text-white"
    :class="
      featuredLayout
        ? 'md:col-span-2 md:flex-row'
        : card.featured
          ? 'md:col-span-2'
          : ''
    "
  >
    <div
      v-if="showImage"
      class="relative shrink-0 overflow-hidden bg-neutral-200 dark:bg-neutral-800"
      :class="
        containImage
          ? 'aspect-[2/1]'
          : featuredLayout
            ? 'aspect-[16/10] md:aspect-auto md:min-h-[17.5rem] md:w-[38%] md:self-stretch'
            : 'aspect-[16/10]'
      "
    >
      <img
        :src="imageSrc"
        :alt="card.title"
        class="absolute inset-0 h-full w-full"
        :class="containImage ? 'object-contain object-center' : 'object-cover'"
        loading="lazy"
        decoding="async"
        referrerpolicy="no-referrer"
        @error="onImageError"
      />
    </div>

    <div
      class="flex min-w-0 flex-1 flex-col justify-between gap-5 p-5 md:p-6"
    >
      <div class="min-w-0">
        <p class="text-sm text-neutral-700 dark:text-neutral-200">
          {{ card.category }}
        </p>
        <h2
          class="mt-2 text-pretty text-2xl font-semibold tracking-tight md:text-[1.7rem]"
        >
          {{ card.title }}
        </h2>
        <p
          v-if="card.detail"
          class="mt-2 text-sm text-neutral-700 dark:text-neutral-200"
        >
          {{ card.detail }}
        </p>
      </div>

      <div
        v-if="card.progress != null"
        class="space-y-2"
      >
        <div
          class="h-1.5 overflow-hidden rounded-full bg-neutral-200 dark:bg-neutral-800"
          role="progressbar"
          :aria-valuenow="Math.round(card.progress)"
          aria-valuemin="0"
          aria-valuemax="100"
        >
          <div
            class="h-full rounded-full bg-neutral-950 dark:bg-white"
            :style="{ width: `${card.progress}%` }"
          />
        </div>
      </div>

      <div
        v-else-if="card.bars?.length"
        class="flex h-12 items-end gap-1"
        aria-hidden="true"
      >
        <span
          v-for="bar in card.bars"
          :key="bar.label"
          class="flex-1 rounded-t-sm bg-neutral-950/80 dark:bg-white/80"
          :style="{ height: `${Math.max(12, bar.ratio * 100)}%` }"
        />
      </div>
    </div>
  </component>
</template>
