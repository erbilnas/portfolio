<template>
  <canvas
    ref="canvasRef"
    aria-hidden="true"
    class="pointer-events-none absolute max-w-none"
    style="z-index: 30; width: 0; height: 0"
  />
</template>

<script setup lang="ts">
import {
  mountGlassLens,
  type GlassLensHandle,
} from "~/utils/liquid-glass/glass-lens";

const props = withDefaults(
  defineProps<{
    value: string | number | null;
    orientation?: "horizontal" | "vertical";
    disabled?: boolean;
  }>(),
  {
    disabled: false,
  },
);

const canvasRef = ref<HTMLCanvasElement | null>(null);
let handle: GlassLensHandle | null = null;

onMounted(() => {
  const canvas = canvasRef.value;
  if (!canvas) return;
  handle = mountGlassLens(canvas, props.orientation, props.disabled);
  handle?.sync(false);
});

watch(
  () => props.value,
  () => handle?.sync(true),
  { flush: "post" },
);

onUnmounted(() => {
  handle?.destroy();
  handle = null;
});
</script>
