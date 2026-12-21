<template>
  <canvas
    ref="canvasRef"
    aria-hidden="true"
    class="pointer-events-none absolute max-w-none"
    :style="{ zIndex: zIndex, width: 0, height: 0 }"
  />
</template>

<script setup lang="ts">
import {
  mountGlassLayer,
  type GlassLayerHandle,
  type GlassLayerProps,
} from "~/utils/liquid-glass/glass-layer";

const props = withDefaults(
  defineProps<
    GlassLayerProps & {
      zIndex?: number;
    }
  >(),
  {
    material: "clear",
    tint: 0.6,
    swell: true,
    pull: true,
    disabled: false,
    zIndex: -1,
  },
);

const canvasRef = ref<HTMLCanvasElement | null>(null);
let handle: GlassLayerHandle | null = null;

const currentProps = (): GlassLayerProps => ({
  material: props.material,
  droplet: props.droplet,
  tint: props.tint,
  blur: props.blur,
  backdrop: props.backdrop,
  live: props.live,
  slack: props.slack,
  except: props.except,
  trigger: props.trigger,
  disabled: props.disabled,
  swell: props.swell,
  pulse: props.pulse,
  pulseHold: props.pulseHold,
  pull: props.pull,
  restHeight: props.restHeight,
  optics: props.optics,
});

onMounted(() => {
  const canvas = canvasRef.value;
  if (!canvas) return;
  handle = mountGlassLayer(canvas, currentProps);
});

watch(
  () => [
    props.material,
    props.droplet,
    props.tint,
    props.blur,
    props.disabled,
    props.swell,
    props.pulse,
    props.optics,
    props.restHeight,
  ],
  () => handle?.poke(),
);

onUnmounted(() => {
  handle?.destroy();
  handle = null;
});
</script>
