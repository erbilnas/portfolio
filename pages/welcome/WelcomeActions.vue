<script setup lang="ts">
import {
  BookOpen,
  ChevronDown,
  LayoutGrid,
  Sparkles,
  Terminal,
} from "lucide-vue-next";
import LiquidGlass from "@/components/ui/liquid-glass/LiquidGlass.vue";
import { useResumeDrawer } from "~/composables/use-resume-drawer";
import {
  ecosystemStatusDotClass,
  formatEcosystemLatency,
  toEcosystemStatusMap,
  type EcosystemStatusApiPayload,
  type EcosystemStatusView,
} from "~/utils/ecosystem-status";

const { t } = useI18n();
const { openResumeDrawer } = useResumeDrawer();

const sites = [
  {
    id: "how2",
    href: "https://how2.erbilnas.com",
    nameKey: "welcome.sitesHow2",
    descKey: "welcome.sitesHow2Desc",
    labelKey: "welcome.sitesHow2Aria",
    icon: BookOpen,
  },
  {
    id: "skills",
    href: "https://skills.erbilnas.com/",
    nameKey: "welcome.sitesSkills",
    descKey: "welcome.sitesSkillsDesc",
    labelKey: "welcome.sitesSkillsAria",
    icon: Sparkles,
  },
  {
    id: "scripts",
    href: "https://scripts.erbilnas.com/",
    nameKey: "welcome.sitesScripts",
    descKey: "welcome.sitesScriptsDesc",
    labelKey: "welcome.sitesScriptsAria",
    icon: Terminal,
  },
];

const rootRef = ref<HTMLElement | null>(null);
const triggerRef = ref<HTMLButtonElement | null>(null);
const menuRef = ref<HTMLElement | null>(null);
const open = ref(false);
const menuStyle = ref<Record<string, string>>({});
const statusById = ref<Record<string, EcosystemStatusView>>({});
const statusRequested = ref(false);
let idleHandle: number | undefined;
let idleTimeout: ReturnType<typeof setTimeout> | undefined;

const resumeSegmentClass =
  "inline-flex h-10 items-center justify-center gap-1 whitespace-nowrap rounded-[14px] px-2.5 text-[13px] transition-[color,background-color] duration-150 ease-out focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-foreground sm:gap-1.5 sm:px-3.5 sm:text-sm";

function closeMenu(restoreFocus = false) {
  if (!open.value) return;
  open.value = false;
  if (restoreFocus) triggerRef.value?.focus();
}

function placeMenu() {
  const root = rootRef.value;
  if (!root || typeof window === "undefined") return;
  const rect = root.getBoundingClientRect();
  const width = Math.min(320, window.innerWidth - 32);
  const half = width / 2;
  const center = Math.min(
    window.innerWidth - 16 - half,
    Math.max(16 + half, rect.left + rect.width / 2),
  );
  menuStyle.value = {
    top: `${Math.round(rect.bottom + 8)}px`,
    left: `${Math.round(center)}px`,
    width: `${Math.round(width)}px`,
  };
}

async function loadEcosystemStatus() {
  if (statusRequested.value) return;
  statusRequested.value = true;
  try {
    const payload = await $fetch<EcosystemStatusApiPayload>(
      "/api/ecosystem-status",
    );
    statusById.value = toEcosystemStatusMap(payload);
  } catch {
    statusById.value = {};
    statusRequested.value = false;
  }
}

function siteStatus(id: string) {
  return statusById.value[id];
}

function siteStatusLabel(id: string, nameKey: string) {
  const status = siteStatus(id);
  const name = t(nameKey);
  if (!status) return undefined;
  if (status.state === "ok") {
    return t("welcome.sitesStatusOk", {
      name,
      ms: status.latencyMs ?? 0,
    });
  }
  if (status.state === "degraded") {
    return t("welcome.sitesStatusDegraded", { name });
  }
  return t("welcome.sitesStatusDown", { name });
}

function toggleMenu() {
  if (open.value) {
    open.value = false;
    return;
  }
  placeMenu();
  open.value = true;
  void loadEcosystemStatus();
}

function onDocumentPointerDown(event: PointerEvent) {
  if (!open.value || !(event.target instanceof Node)) return;
  if (rootRef.value?.contains(event.target)) return;
  if (menuRef.value?.contains(event.target)) return;
  closeMenu();
}

function onDocumentKeydown(event: KeyboardEvent) {
  if (event.key !== "Escape" || !open.value) return;
  event.preventDefault();
  closeMenu(true);
}

onMounted(() => {
  document.addEventListener("pointerdown", onDocumentPointerDown);
  document.addEventListener("keydown", onDocumentKeydown);
  window.addEventListener("resize", placeMenu);
  window.addEventListener("scroll", placeMenu, { passive: true });
  const idle = window.requestIdleCallback?.bind(window);
  if (idle) {
    idleHandle = idle(() => {
      void loadEcosystemStatus();
    });
  } else {
    idleTimeout = window.setTimeout(() => {
      void loadEcosystemStatus();
    }, 1200);
  }
});

onBeforeUnmount(() => {
  document.removeEventListener("pointerdown", onDocumentPointerDown);
  document.removeEventListener("keydown", onDocumentKeydown);
  window.removeEventListener("resize", placeMenu);
  window.removeEventListener("scroll", placeMenu);
  if (idleHandle != null) window.cancelIdleCallback?.(idleHandle);
  if (idleTimeout != null) window.clearTimeout(idleTimeout);
});
</script>

<template>
  <div ref="rootRef" class="relative flex max-w-full flex-col items-center">
    <LiquidGlass
      layout="inline"
      :radius="18"
      :frost="0.12"
      :border="0.05"
      :blur="8"
      container-class="max-w-full"
      class="max-w-full p-1"
    >
      <div
        class="actions-row inline-flex max-w-full items-center"
        role="group"
        :aria-label="t('welcome.actionsLabel')"
      >
        <button
          type="button"
          :class="[
            resumeSegmentClass,
            'resume-segment px-2 font-medium text-neutral-950 hover:bg-neutral-950/[0.06] active:bg-neutral-950/[0.1] sm:px-4',
            'dark:text-white dark:hover:bg-white/[0.1] dark:active:bg-white/[0.14]',
          ]"
          @click="openResumeDrawer"
        >
          <Icon
            name="ph:read-cv-logo"
            :size="18"
            class="segment-icon shrink-0"
            aria-hidden="true"
          />
          <span>{{ t("common.showResume") }}</span>
        </button>

        <span
          class="mx-0.5 h-5 w-px shrink-0 bg-neutral-950/15 dark:bg-white/20"
          role="separator"
          aria-orientation="vertical"
        />

        <slot />

        <span
          class="mx-0.5 h-5 w-px shrink-0 bg-neutral-950/15 dark:bg-white/20"
          role="separator"
          aria-orientation="vertical"
        />

        <button
          ref="triggerRef"
          type="button"
          :class="[
            resumeSegmentClass,
            'font-medium text-neutral-950 hover:bg-neutral-950/[0.06] active:bg-neutral-950/[0.1]',
            'dark:text-white dark:hover:bg-white/[0.1] dark:active:bg-white/[0.14]',
          ]"
          :aria-expanded="open"
          aria-haspopup="menu"
          aria-controls="welcome-tools-menu"
          :aria-label="t('welcome.toolsAria')"
          @click="toggleMenu"
        >
          <LayoutGrid class="segment-icon h-4 w-4 shrink-0" aria-hidden="true" />
          <span>{{ t("welcome.tools") }}</span>
          <ChevronDown
            class="tools-chevron h-3.5 w-3.5 shrink-0 opacity-70"
            :class="open ? 'rotate-180' : ''"
            aria-hidden="true"
          />
        </button>
      </div>
    </LiquidGlass>

    <Teleport to="body">
      <Transition name="tools-menu">
        <div
          v-if="open"
          ref="menuRef"
          class="fixed z-[65] -translate-x-1/2"
          :style="menuStyle"
        >
          <LiquidGlass
            layout="inline"
            :radius="18"
            :frost="0.9"
            :border="0.05"
            :blur="8"
            container-class="w-full"
            class="w-full p-1.5"
          >
          <div
            id="welcome-tools-menu"
            role="menu"
            :aria-label="t('welcome.sitesLabel')"
            class="flex w-full flex-col"
          >
            <a
              v-for="site in sites"
              :key="site.href"
              :href="site.href"
              target="_blank"
              rel="noopener noreferrer"
              role="menuitem"
              :aria-label="t(site.labelKey)"
              class="group flex items-start gap-2.5 rounded-[14px] px-2.5 py-1.5 text-left transition-[color,background-color] duration-150 ease-out hover:bg-neutral-950/[0.06] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-foreground dark:hover:bg-white/[0.08]"
              @click="closeMenu()"
            >
              <component
                :is="site.icon"
                class="mt-0.5 h-4 w-4 shrink-0 text-neutral-700 dark:text-neutral-200"
                aria-hidden="true"
              />
              <span class="min-w-0 flex-1">
                <span
                  class="block text-sm font-medium text-neutral-950 dark:text-white"
                >
                  {{ t(site.nameKey) }}
                </span>
                <span
                  class="mt-0.5 block text-xs text-neutral-500 dark:text-neutral-400"
                >
                  {{ t(site.descKey) }}
                </span>
              </span>
              <span
                class="mt-0.5 flex min-w-[3.5rem] shrink-0 items-center justify-end gap-1.5"
                :title="siteStatusLabel(site.id, site.nameKey)"
              >
                <span
                  v-if="siteStatus(site.id)"
                  class="h-1.5 w-1.5 rounded-full"
                  :class="ecosystemStatusDotClass(siteStatus(site.id)?.state)"
                  :aria-label="siteStatusLabel(site.id, site.nameKey)"
                  role="img"
                />
                <span
                  v-if="formatEcosystemLatency(siteStatus(site.id))"
                  class="text-[11px] tabular-nums text-neutral-500 dark:text-neutral-400"
                >
                  {{ formatEcosystemLatency(siteStatus(site.id)) }}
                </span>
              </span>
              <span
                aria-hidden="true"
                class="site-arrow mt-0.5 text-sm text-neutral-500 dark:text-neutral-400"
              >↗</span>
            </a>
          </div>
          </LiquidGlass>
        </div>
      </Transition>
    </Teleport>
  </div>
</template>

<style scoped>
.tools-chevron,
.site-arrow {
  transition: transform 150ms ease-out;
}

@media (max-width: 639px) {
  .actions-row :deep(button) {
    gap: 0.25rem;
    padding-left: 0.5rem;
    padding-right: 0.5rem;
    font-size: 12px;
  }

  .resume-segment .segment-icon,
  .actions-row :deep(button .iconify) {
    display: none;
  }
}

.group:hover .site-arrow,
.group:focus-visible .site-arrow {
  transform: translate(1px, -1px);
}

.tools-menu-enter-active,
.tools-menu-leave-active {
  transition:
    opacity 150ms ease-out,
    transform 150ms ease-out;
}

.tools-menu-enter-from,
.tools-menu-leave-to {
  opacity: 0;
  transform: translate(-50%, -4px) scale(0.98);
}

@media (prefers-reduced-motion: reduce) {
  .tools-chevron,
  .site-arrow,
  .tools-menu-enter-active,
  .tools-menu-leave-active {
    transition: none;
  }

  .group:hover .site-arrow,
  .group:focus-visible .site-arrow {
    transform: none;
  }

  .tools-menu-enter-from,
  .tools-menu-leave-to {
    transform: translate(-50%, 0) scale(1);
  }
}
</style>
