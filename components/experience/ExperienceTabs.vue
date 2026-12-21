<script setup lang="ts">
import LiquidGlass from "@/components/ui/liquid-glass/LiquidGlass.vue";
import GlassLens from "@/components/ui/liquid-glass/GlassLens.vue";
import { useLiquidGlass } from "~/composables/use-liquid-glass";
import type { ExperienceTabKey } from "~/types/experience";

interface TabOption {
  key: ExperienceTabKey;
  label: string;
}

interface Props {
  tabs: TabOption[];
  activeKey: ExperienceTabKey;
}

interface Emits {
  (e: "update:activeKey", value: ExperienceTabKey): void;
}

defineProps<Props>();
const emit = defineEmits<Emits>();
const { enabled } = useLiquidGlass();
</script>

<template>
  <LiquidGlass
    layout="inline"
    :radius="18"
    :frost="0.12"
    :border="0.04"
    :blur="8"
    :scale="-120"
    container-class="max-w-full"
    class="max-w-full"
  >
    <div
      class="relative isolate inline-flex max-w-full items-center gap-0.5 overflow-x-auto p-1.5 scrollbar-hide"
      role="tablist"
      data-glass-host=""
      :aria-label="$t('experience.title')"
    >
      <GlassLens
        v-if="enabled"
        :value="activeKey"
      />
      <button
        v-for="tab in tabs"
        :id="`experience-tab-${tab.key}`"
        :key="tab.key"
        type="button"
        role="tab"
        :aria-selected="activeKey === tab.key"
        :aria-controls="`experience-panel-${tab.key}`"
        class="relative z-10 shrink-0 rounded-[12px] px-3.5 py-2 text-[13px] transition-[background-color,color] duration-150 ease-out focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-neutral-400 focus-visible:ring-offset-2 focus-visible:ring-offset-white dark:focus-visible:ring-neutral-500 dark:focus-visible:ring-offset-black md:px-4 [[data-glass-moving]_&]:transition-none"
        :class="
          activeKey === tab.key
            ? 'font-medium text-neutral-950 dark:text-white'
            : 'font-normal text-neutral-600 hover:bg-neutral-950/[0.05] hover:text-neutral-950 active:bg-neutral-950/[0.08] active:text-neutral-950 dark:text-neutral-300 dark:hover:bg-white/[0.08] dark:hover:text-white dark:active:bg-white/[0.12] dark:active:text-white'
        "
        @click="emit('update:activeKey', tab.key)"
      >
        <span
          v-if="activeKey === tab.key"
          aria-hidden="true"
          data-glass-highlight=""
          class="absolute inset-0 rounded-[12px] bg-neutral-950/[0.1] dark:bg-white/[0.16] [[data-glass-moving]_&]:opacity-80"
        />
        <span class="relative z-20 text-inherit">{{ tab.label }}</span>
      </button>
    </div>
  </LiquidGlass>
</template>
