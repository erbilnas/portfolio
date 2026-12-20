<script lang="ts" setup>
import { cn } from "@/lib/utils";
import { useSettings } from "~/composables/settings";
import { PERSONAS } from "~/utils/persona";

const props = withDefaults(
  defineProps<{
    labelledBy?: string;
    compact?: boolean;
  }>(),
  {
    labelledBy: undefined,
    compact: false,
  },
);

const { t } = useI18n();
const { persona, setPersona } = useSettings();

const trackClass = computed(() =>
  cn(
    "grid grid-cols-3 gap-0.5 rounded-lg bg-neutral-100 p-0.5 dark:bg-white/[0.06]",
    props.compact ? "w-full" : "w-full max-w-[22rem]",
  ),
);

const baseButtonClass = computed(() =>
  cn(
    "inline-flex items-center justify-center rounded-md px-2 font-medium transition-colors duration-150 ease-out",
    "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-neutral-400 focus-visible:ring-offset-2 focus-visible:ring-offset-white dark:focus-visible:ring-neutral-500 dark:focus-visible:ring-offset-black",
    props.compact ? "h-8 text-[12px]" : "h-9 text-[12px] sm:text-[13px]",
  ),
);

const activeButtonClass =
  "bg-white text-neutral-950 shadow-sm dark:bg-neutral-900 dark:text-white";
const idleButtonClass =
  "text-neutral-600 hover:text-neutral-950 dark:text-neutral-300 dark:hover:text-white";
</script>

<template>
  <div
    :class="trackClass"
    role="group"
    :aria-label="labelledBy ? undefined : t('persona.label')"
    :aria-labelledby="labelledBy"
  >
    <button
      v-for="value in PERSONAS"
      :key="value"
      type="button"
      :class="[
        baseButtonClass,
        persona === value ? activeButtonClass : idleButtonClass,
      ]"
      :aria-pressed="persona === value"
      @click="setPersona(value)"
    >
      {{ t(`persona.${value}`) }}
    </button>
  </div>
</template>
