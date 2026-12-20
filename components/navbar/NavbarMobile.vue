<script lang="ts" setup>
import { useActiveNavSection, useI18n } from "#imports";
import LiquidGlass from "@/components/ui/liquid-glass/LiquidGlass.vue";
import { useNavbarVibesPreview } from "@/composables/navbar";
import { useSettings } from "@/composables/settings";
import {
  roundedRectPerimeter,
  roundedRectProgressPath,
  strokeDashOffset,
} from "@/utils/rounded-rect-progress";
import { useCommandPalette } from "@/composables/use-command-palette";
import { Bot, Menu, Search, X } from "lucide-vue-next";
import NavbarVibesDockMark from "./NavbarVibesDockMark.vue";
import NavbarVibesPreviewBlock from "./NavbarVibesPreviewBlock.vue";
import type { NavigationItem } from "./navbar.types";

interface Props {
  navigationItems: NavigationItem[];
  mobileMenuOpen: boolean;
}

const props = defineProps<Props>();

const emit = defineEmits<{
  toggleMenu: [];
  navItemClick: [action: () => void];
  overlayClick: [];
}>();

const STROKE_INSET = 3;
const PATH_INSET = 1.25;
const PILL_RADIUS = 20;

const { t } = useI18n();
const route = useRoute();
const { openCommandPalette } = useCommandPalette();
const { preview: vibesPreview } = useNavbarVibesPreview();
const { reducedMotion } = useSettings();
const activeNavSection = useActiveNavSection();

const pillRef = ref<HTMLElement | null>(null);
const pillSize = reactive({ width: 0, height: 0 });
const scrollProgress = ref(0);

const sectionLabel = computed(() => {
  if (route.path === "/bots") return t("nav.bots");
  const match = props.navigationItems.find(
    (item) => item.id && item.id === activeNavSection.value,
  );
  return match?.label ?? t("nav.welcome");
});

const svgWidth = computed(() => pillSize.width + STROKE_INSET * 2);
const svgHeight = computed(() => pillSize.height + STROKE_INSET * 2);
const strokeRadius = computed(() => PILL_RADIUS + STROKE_INSET);
const perimeter = computed(() =>
  roundedRectPerimeter(
    svgWidth.value - PATH_INSET * 2,
    svgHeight.value - PATH_INSET * 2,
    strokeRadius.value,
  ),
);
const progressPath = computed(() =>
  roundedRectProgressPath(
    svgWidth.value,
    svgHeight.value,
    strokeRadius.value,
    PATH_INSET,
  ),
);
const dashOffset = computed(() =>
  strokeDashOffset(perimeter.value, scrollProgress.value),
);
const percentDisplay = computed(() => Math.round(scrollProgress.value * 100));

const getAriaLabel = (item: NavigationItem) => {
  if (item.id === "current-vibes" && vibesPreview.value) {
    const live = vibesPreview.value.isLive ? `${t("nav.vibesLive")}: ` : "";
    return `${item.label}: ${live}${vibesPreview.value.category} ${vibesPreview.value.title}`;
  }
  return item.label;
};

const measurePill = () => {
  const el = pillRef.value;
  if (!el) return;
  pillSize.width = el.offsetWidth;
  pillSize.height = el.offsetHeight;
};

const updatePageScroll = () => {
  const height = document.documentElement.scrollHeight - window.innerHeight;
  scrollProgress.value = height > 0 ? window.scrollY / height : 0;
};

let resizeObserver: ResizeObserver | null = null;

onMounted(() => {
  measurePill();
  updatePageScroll();
  window.addEventListener("scroll", updatePageScroll, { passive: true });
  window.addEventListener("resize", updatePageScroll, { passive: true });

  if (pillRef.value) {
    resizeObserver = new ResizeObserver(() => {
      measurePill();
    });
    resizeObserver.observe(pillRef.value);
  }
});

onUnmounted(() => {
  window.removeEventListener("scroll", updatePageScroll);
  window.removeEventListener("resize", updatePageScroll);
  resizeObserver?.disconnect();
});

watch(sectionLabel, async () => {
  await nextTick();
  measurePill();
});
</script>

<template>
  <div>
    <Transition
      :enter-active-class="reducedMotion ? '' : 'transition-opacity duration-200'"
      :leave-active-class="reducedMotion ? '' : 'transition-opacity duration-150'"
      enter-from-class="opacity-0"
      enter-to-class="opacity-100"
      leave-from-class="opacity-100"
      leave-to-class="opacity-0"
    >
      <div
        v-if="mobileMenuOpen"
        class="fixed inset-0 z-40 bg-black/40"
        @click.stop="emit('overlayClick')"
      />
    </Transition>

    <div
      class="fixed left-1/2 top-[max(0.75rem,env(safe-area-inset-top))] z-[60] flex w-max max-w-[calc(100vw-2rem)] -translate-x-1/2 flex-col items-center"
    >
      <div
        ref="pillRef"
        class="island-shell relative overflow-visible rounded-[20px] bg-white/95 backdrop-blur-md dark:bg-neutral-950/95"
      >
        <svg
          v-if="pillSize.width > 0 && progressPath"
          class="pointer-events-none absolute overflow-visible text-neutral-950 dark:text-white"
          :width="svgWidth"
          :height="svgHeight"
          :viewBox="`0 0 ${svgWidth} ${svgHeight}`"
          :style="{
            left: `-${STROKE_INSET}px`,
            top: `-${STROKE_INSET}px`,
          }"
          role="progressbar"
          :aria-label="t('common.scrollProgress')"
          :aria-valuenow="percentDisplay"
          aria-valuemin="0"
          aria-valuemax="100"
        >
          <path
            :d="progressPath"
            fill="none"
            stroke="currentColor"
            stroke-width="1.5"
            class="opacity-20"
          />
          <path
            :d="progressPath"
            fill="none"
            stroke="currentColor"
            stroke-width="1.5"
            stroke-linecap="round"
            :stroke-dasharray="perimeter"
            :stroke-dashoffset="dashOffset"
            :class="
              reducedMotion
                ? ''
                : 'transition-[stroke-dashoffset] duration-150 ease-out'
            "
          />
        </svg>

        <LiquidGlass
          layout="inline"
          :radius="PILL_RADIUS"
          :frost="0.12"
          :border="0.04"
          class="max-w-[calc(100vw-2rem)]"
        >
          <button
            type="button"
            class="flex h-10 max-w-[calc(100vw-2rem)] items-center gap-2 px-3.5 text-neutral-950 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-neutral-400 focus-visible:ring-offset-2 focus-visible:ring-offset-white dark:text-white dark:focus-visible:ring-neutral-500 dark:focus-visible:ring-offset-black"
            :aria-expanded="mobileMenuOpen"
            aria-controls="mobile-nav-menu"
            :aria-label="mobileMenuOpen ? t('nav.closeMenu') : t('nav.openMenu')"
            @click.stop="emit('toggleMenu')"
          >
            <span
              class="max-w-[9.5rem] truncate text-[13px] font-medium tracking-tight"
            >
              {{ sectionLabel }}
            </span>
            <component
              :is="mobileMenuOpen ? X : Menu"
              class="size-4 shrink-0"
              :stroke-width="1.75"
              aria-hidden="true"
            />
          </button>
        </LiquidGlass>
      </div>
    </div>

    <Transition
      :enter-active-class="
        reducedMotion ? '' : 'transition-transform duration-300 ease-out'
      "
      :leave-active-class="
        reducedMotion ? '' : 'transition-transform duration-200 ease-in'
      "
      :enter-from-class="reducedMotion ? '' : 'translate-y-full'"
      :enter-to-class="reducedMotion ? '' : 'translate-y-0'"
      :leave-from-class="reducedMotion ? '' : 'translate-y-0'"
      :leave-to-class="reducedMotion ? '' : 'translate-y-full'"
    >
      <div
        v-if="mobileMenuOpen"
        id="mobile-nav-menu"
        class="fixed bottom-0 left-0 right-0 z-50 overflow-hidden rounded-t-3xl rounded-b-none bg-white/95 pb-[max(1.25rem,env(safe-area-inset-bottom))] backdrop-blur-md dark:bg-neutral-950/95"
        @click.stop
      >
        <div class="flex justify-center pt-2.5" aria-hidden="true">
          <span
            class="h-1 w-9 rounded-full bg-neutral-300 dark:bg-neutral-600"
          />
        </div>
        <LiquidGlass
          layout="inline"
          :radius="24"
          :frost="0.92"
        >
          <nav
            class="flex max-h-[min(32rem,calc(100dvh-8rem))] flex-col gap-0.5 overflow-y-auto px-2 pb-2 pt-1"
            :aria-label="t('nav.menu')"
          >
            <button
              v-for="item in navigationItems"
              :key="item.id ?? item.label"
              type="button"
              class="flex items-center gap-3 rounded-[12px] px-3 py-2.5 text-left text-neutral-700 transition-colors hover:bg-neutral-950/[0.06] hover:text-neutral-950 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-neutral-400 dark:text-neutral-300 dark:hover:bg-white/[0.08] dark:hover:text-white dark:focus-visible:ring-neutral-500"
              :aria-label="getAriaLabel(item)"
              @click.stop="emit('navItemClick', item.action)"
            >
              <span class="relative inline-flex size-5 shrink-0 items-center justify-center">
                <component
                  :is="item.icon"
                  class="size-[18px]"
                  :stroke-width="1.75"
                  aria-hidden="true"
                />
                <span
                  v-if="item.badge"
                  class="absolute -right-0.5 -top-0.5 size-1.5 rounded-full bg-neutral-950 dark:bg-white"
                  aria-hidden="true"
                />
                <NavbarVibesDockMark
                  v-else-if="item.id === 'current-vibes' && vibesPreview"
                  :preview="vibesPreview"
                />
              </span>
              <span class="flex min-w-0 flex-1 flex-col gap-1">
                <span class="text-sm font-medium">{{ item.label }}</span>
                <NavbarVibesPreviewBlock
                  v-if="item.id === 'current-vibes' && vibesPreview"
                  :preview="vibesPreview"
                  compact
                />
              </span>
            </button>
            <button
              type="button"
              class="flex items-center gap-3 rounded-[12px] px-3 py-2.5 text-left text-neutral-700 transition-colors hover:bg-neutral-950/[0.06] hover:text-neutral-950 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-neutral-400 dark:text-neutral-300 dark:hover:bg-white/[0.08] dark:hover:text-white dark:focus-visible:ring-neutral-500"
              :aria-label="t('nav.bots')"
              @click.stop="emit('navItemClick', () => navigateTo('/bots'))"
            >
              <span class="relative inline-flex size-5 shrink-0 items-center justify-center">
                <Bot
                  class="size-[18px]"
                  :stroke-width="1.75"
                  aria-hidden="true"
                />
              </span>
              <span class="text-sm font-medium">{{ t("nav.bots") }}</span>
            </button>
            <button
              type="button"
              class="flex items-center gap-3 rounded-[12px] px-3 py-2.5 text-left text-neutral-700 transition-colors hover:bg-neutral-950/[0.06] hover:text-neutral-950 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-neutral-400 dark:text-neutral-300 dark:hover:bg-white/[0.08] dark:hover:text-white dark:focus-visible:ring-neutral-500"
              :aria-label="t('commandPalette.open')"
              @click.stop="emit('navItemClick', openCommandPalette)"
            >
              <span class="relative inline-flex size-5 shrink-0 items-center justify-center">
                <Search
                  class="size-[18px]"
                  :stroke-width="1.75"
                  aria-hidden="true"
                />
              </span>
              <span class="text-sm font-medium">{{ t("commandPalette.open") }}</span>
            </button>
          </nav>
        </LiquidGlass>
      </div>
    </Transition>
  </div>
</template>
