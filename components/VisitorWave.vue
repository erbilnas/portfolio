<script setup lang="ts">
import { useSettings } from "~/composables/settings";

const WAVE_SENT_KEY = "wave-sent-at";
const WAVE_COOLDOWN_MS = 12 * 60 * 60 * 1000;

const { t } = useI18n();
const { reducedMotion } = useSettings();

const count = ref<number | null>(null);
const pending = ref(false);
const waved = ref(false);
const errorKey = ref<"rateLimited" | "error" | "">("");
const pulse = ref(false);

const countLabel = computed(() =>
  count.value === null ? "" : String(count.value),
);

function readSentAt(): number {
  if (!import.meta.client) return 0;
  try {
    const raw = window.localStorage.getItem(WAVE_SENT_KEY);
    const value = raw ? Number(raw) : 0;
    return Number.isFinite(value) ? value : 0;
  } catch {
    return 0;
  }
}

function markSent() {
  waved.value = true;
  try {
    window.localStorage.setItem(WAVE_SENT_KEY, String(Date.now()));
  } catch {
    // Ignore storage failures; the server cooldown still applies.
  }
}

async function loadCount() {
  try {
    const payload = await $fetch<{ count?: number }>("/api/wave");
    if (typeof payload?.count === "number") count.value = payload.count;
  } catch {
    count.value = count.value ?? 0;
  }
}

async function sendWave() {
  if (pending.value || waved.value) return;
  pending.value = true;
  errorKey.value = "";
  try {
    const payload = await $fetch<{ count?: number }>("/api/wave", {
      method: "POST",
    });
    if (typeof payload?.count === "number") count.value = payload.count;
    markSent();
    if (!reducedMotion.value) {
      pulse.value = true;
      window.setTimeout(() => {
        pulse.value = false;
      }, 420);
    }
  } catch (error: unknown) {
    const status =
      error && typeof error === "object" && "statusCode" in error
        ? Number((error as { statusCode?: number }).statusCode)
        : 0;
    const data =
      error && typeof error === "object" && "data" in error
        ? (error as { data?: { count?: number } }).data
        : undefined;
    if (typeof data?.count === "number") count.value = data.count;
    if (status === 429) {
      markSent();
      errorKey.value = "rateLimited";
    } else {
      errorKey.value = "error";
    }
  } finally {
    pending.value = false;
  }
}

onMounted(() => {
  const sentAt = readSentAt();
  waved.value = sentAt > 0 && Date.now() - sentAt < WAVE_COOLDOWN_MS;
  void loadCount();
});
</script>

<template>
  <div class="flex flex-col items-center gap-1.5">
    <button
      type="button"
      class="inline-flex h-9 items-center gap-2 rounded-full px-3.5 text-[13px] text-neutral-600 ring-1 ring-neutral-200/90 transition-colors duration-150 ease-out hover:text-neutral-950 hover:ring-neutral-300 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-neutral-400 disabled:cursor-default disabled:opacity-70 dark:text-neutral-300 dark:ring-white/15 dark:hover:text-white dark:hover:ring-white/25 dark:focus-visible:ring-neutral-500"
      :class="pulse ? 'text-neutral-950 dark:text-white' : ''"
      :disabled="pending || waved"
      :aria-pressed="waved"
      @click="sendWave"
    >
      <span>{{ waved ? t("wave.sent") : t("wave.action") }}</span>
      <span
        v-if="countLabel"
        class="tabular-nums text-neutral-400 dark:text-neutral-500"
      >
        {{ countLabel }}
      </span>
    </button>
    <p
      v-if="errorKey"
      class="text-xs text-neutral-500 dark:text-neutral-400"
      role="status"
    >
      {{ t(`wave.${errorKey}`) }}
    </p>
  </div>
</template>
