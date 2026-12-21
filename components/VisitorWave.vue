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
  <div class="flex flex-col items-center">
    <button
      type="button"
      class="inline-flex h-10 items-center justify-center gap-1.5 whitespace-nowrap rounded-[14px] px-3.5 text-sm font-medium text-neutral-950 transition-[color,background-color] duration-150 ease-out hover:bg-neutral-950/[0.06] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-foreground active:bg-neutral-950/[0.1] disabled:cursor-default dark:text-white dark:hover:bg-white/[0.1] dark:active:bg-white/[0.14]"
      :class="pulse ? 'text-neutral-950 dark:text-white' : ''"
      :disabled="pending || waved"
      :aria-pressed="waved"
      :aria-label="
        countLabel
          ? `${waved ? t('wave.sent') : t('wave.action')} (${countLabel})`
          : waved
            ? t('wave.sent')
            : t('wave.action')
      "
      @click="sendWave"
    >
      <Icon
        name="ph:hand-waving"
        :size="18"
        class="shrink-0"
        aria-hidden="true"
      />
      <span>{{ waved ? t("wave.sent") : t("wave.action") }}</span>
      <span
        v-if="countLabel"
        class="tabular-nums text-neutral-500 dark:text-neutral-400"
      >
        {{ countLabel }}
      </span>
    </button>
    <p
      v-if="errorKey"
      class="mt-1.5 text-xs text-neutral-500 dark:text-neutral-400"
      role="status"
    >
      {{ t(`wave.${errorKey}`) }}
    </p>
  </div>
</template>
