<template>
  <div
    ref="liquidGlassRoot"
    class="effect"
    :class="[
      props.layout === 'inline' ? 'effect--inline' : 'effect--fixed',
      useCheapGlass ? 'effect--cheap' : '',
      props.containerClass,
    ]"
    :style="baseStyle"
  >
    <div :class="cn('slot-container', props.class)">
      <slot />
    </div>

    <svg
      v-if="filterReady"
      class="filter"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
    >
      <defs>
        <filter :id="filterId" color-interpolation-filters="sRGB">
          <feImage
            x="0"
            y="0"
            width="100%"
            height="100%"
            :href="displacementDataUri"
            result="map"
          />
          <feDisplacementMap
            in="SourceGraphic"
            in2="map"
            :xChannelSelector="xChannel"
            :yChannelSelector="yChannel"
            :scale="scale + rOffset"
            result="dispRed"
          />
          <feColorMatrix
            in="dispRed"
            type="matrix"
            values="1 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 1 0"
            result="red"
          />
          <feDisplacementMap
            in="SourceGraphic"
            in2="map"
            :xChannelSelector="xChannel"
            :yChannelSelector="yChannel"
            :scale="scale + gOffset"
            result="dispGreen"
          />
          <feColorMatrix
            in="dispGreen"
            type="matrix"
            values="0 0 0 0 0 0 1 0 0 0 0 0 0 0 0 0 0 0 1 0"
            result="green"
          />
          <feDisplacementMap
            in="SourceGraphic"
            in2="map"
            :xChannelSelector="xChannel"
            :yChannelSelector="yChannel"
            :scale="scale + bOffset"
            result="dispBlue"
          />
          <feColorMatrix
            in="dispBlue"
            type="matrix"
            values="0 0 0 0 0 0 0 0 0 0 0 0 1 0 0 0 0 0 1 0"
            result="blue"
          />
          <feBlend in="red" in2="green" mode="screen" result="rg" />
          <feBlend in="rg" in2="blue" mode="screen" result="output" />
          <feGaussianBlur :stdDeviation="displace" />
        </filter>
      </defs>
    </svg>
  </div>
</template>

<script setup lang="ts">
import {
  computed,
  onMounted,
  onUnmounted,
  reactive,
  ref,
  useId,
  type HTMLAttributes,
} from "vue";
import { cn } from "~/lib/utils";

interface Props {
  radius?: number;
  border?: number;
  lightness?: number;
  displace?: number;
  blend?: string;
  xChannel?: "R" | "G" | "B";
  yChannel?: "R" | "G" | "B";
  alpha?: number;
  blur?: number;
  rOffset?: number;
  gOffset?: number;
  bOffset?: number;
  scale?: number;
  frost?: number;
  /** `fixed` for docks/overlays; `inline` for buttons and in-flow chrome. */
  layout?: "fixed" | "inline";
  class?: HTMLAttributes["class"];
  containerClass?: HTMLAttributes["class"];
}

const props = withDefaults(defineProps<Props>(), {
  radius: 16,
  border: 0.07,
  lightness: 50,
  blend: "difference",
  xChannel: "R",
  yChannel: "B",
  alpha: 0.93,
  blur: 11,
  rOffset: 0,
  gOffset: 10,
  bOffset: 20,
  scale: -180,
  frost: 0.05,
  layout: "fixed",
});

const liquidGlassRoot = ref<HTMLElement | null>(null);
const dimensions = reactive({
  width: 0,
  height: 0,
});

let observer: ResizeObserver | null = null;
let coarsePointerMq: MediaQueryList | null = null;
let narrowViewportMq: MediaQueryList | null = null;

/** Coarse pointer or narrow viewport: frost + light CSS blur, no SVG displacement. */
const useCheapGlass = ref(false);

function syncCheapGlass() {
  if (!import.meta.client) {
    useCheapGlass.value = false;
    return;
  }
  const coarse = coarsePointerMq?.matches ?? false;
  const narrow = narrowViewportMq?.matches ?? false;
  useCheapGlass.value = coarse || narrow;
}

const filterId = `lg-filter-${useId().replace(/[^a-zA-Z0-9_-]/g, "")}`;

// SSR and the first client paint have no measured size, so a 0x0 displacement
// map would flash a broken SVG filter before hydration or cheap-glass mode.
const filterReady = computed(
  () =>
    !useCheapGlass.value && dimensions.width > 0 && dimensions.height > 0,
);

const baseStyle = computed(() => {
  if (useCheapGlass.value) {
    return {
      "--frost": Math.max(props.frost, 0.14),
      "border-radius": `${props.radius}px`,
    };
  }
  return {
    "--frost": props.frost,
    "--lg-filter": filterReady.value ? `url(#${filterId})` : "none",
    "border-radius": `${props.radius}px`,
  };
});

const displacementImage = computed(() => {
  const border =
    Math.min(dimensions.width, dimensions.height) * (props.border * 0.5);
  const yBorder =
    Math.min(dimensions.width, dimensions.height) * (props.border * 0.5);

  return `
    <svg viewBox="0 0 ${dimensions.width} ${
    dimensions.height
  }" xmlns="http://www.w3.org/2000/svg">
      <defs>
        <linearGradient id="red" x1="100%" y1="0%" x2="0%" y2="0%">
          <stop offset="0%" stop-color="#0000"/>
          <stop offset="100%" stop-color="red"/>
        </linearGradient>
        <linearGradient id="blue" x1="0%" y1="0%" x2="0%" y2="100%">
          <stop offset="0%" stop-color="#0000"/>
          <stop offset="100%" stop-color="blue"/>
        </linearGradient>
      </defs>
      <rect x="0" y="0" width="${dimensions.width}" height="${
    dimensions.height
  }" fill="black"></rect>
      <rect x="0" y="0" width="${dimensions.width}" height="${
    dimensions.height
  }" rx="${props.radius}" fill="url(#red)" />
      <rect x="0" y="0" width="${dimensions.width}" height="${
    dimensions.height
  }" rx="${props.radius}" fill="url(#blue)" style="mix-blend-mode: ${
    props.blend
  }" />
      <rect
        x="${border}"
        y="${yBorder}"
        width="${dimensions.width - border * 2}"
        height="${dimensions.height - border * 2}"
        rx="${props.radius}"
        fill="hsl(0 0% ${props.lightness}% / ${props.alpha})"
        style="filter:blur(${props.blur}px)"
      />
    </svg>
  `;
});

const displacementDataUri = computed(() => {
  const encoded = encodeURIComponent(displacementImage.value);
  return `data:image/svg+xml,${encoded}`;
});

onMounted(() => {
  if (!liquidGlassRoot.value) return;

  if (import.meta.client) {
    coarsePointerMq = window.matchMedia("(pointer: coarse)");
    narrowViewportMq = window.matchMedia("(max-width: 768px)");
    syncCheapGlass();
    coarsePointerMq.addEventListener("change", syncCheapGlass);
    narrowViewportMq.addEventListener("change", syncCheapGlass);
  }

  observer = new ResizeObserver((entries) => {
    if (useCheapGlass.value) return;
    const entry = entries[0];
    if (!entry) return;

    let width = 0;
    let height = 0;

    if (entry.borderBoxSize && entry.borderBoxSize?.length) {
      width = entry.borderBoxSize[0]!.inlineSize;
      height = entry.borderBoxSize[0]!.blockSize;
    } else if (entry.contentRect) {
      width = entry.contentRect.width;
      height = entry.contentRect.height;
    }

    dimensions.width = width;
    dimensions.height = height;
  });

  observer.observe(liquidGlassRoot.value);
});

onUnmounted(() => {
  observer?.disconnect();
  coarsePointerMq?.removeEventListener("change", syncCheapGlass);
  narrowViewportMq?.removeEventListener("change", syncCheapGlass);
});
</script>

<style scoped>
.effect {
  display: block;
  opacity: 1;
  border-radius: inherit;
  backdrop-filter: var(--lg-filter);
  background: light-dark(
    hsl(0 0% 100% / var(--frost, 0)),
    hsl(0 0% 0% / var(--frost, 0))
  );
  box-shadow: 0 0 2px 1px
      light-dark(
        color-mix(in oklch, canvasText, #0000 85%),
        color-mix(in oklch, canvasText, #0000 90%)
      )
      inset,
    0 0 10px 4px
      light-dark(
        color-mix(in oklch, canvasText, #0000 90%),
        color-mix(in oklch, canvasText, #0000 95%)
      )
      inset,
    0px 4px 16px rgba(17, 17, 26, 0.05), 0px 8px 24px rgba(17, 17, 26, 0.05),
    0px 16px 56px rgba(17, 17, 26, 0.05),
    0px 4px 16px rgba(17, 17, 26, 0.05) inset,
    0px 8px 24px rgba(17, 17, 26, 0.05) inset,
    0px 16px 56px rgba(17, 17, 26, 0.05) inset;
}

.effect--cheap {
  backdrop-filter: blur(10px) saturate(1.1);
  -webkit-backdrop-filter: blur(10px) saturate(1.1);
  background: light-dark(
    hsl(0 0% 100% / max(var(--frost, 0.14), 0.14)),
    hsl(0 0% 0% / max(var(--frost, 0.14), 0.18))
  );
}

.effect--fixed {
  position: fixed;
}

.effect--inline {
  position: relative;
  display: inline-flex;
  vertical-align: middle;
  box-shadow: 0 0 1px 1px
      light-dark(
        color-mix(in oklch, canvasText, #0000 88%),
        color-mix(in oklch, canvasText, #0000 92%)
      )
      inset,
    0 0 8px 2px
      light-dark(
        color-mix(in oklch, canvasText, #0000 92%),
        color-mix(in oklch, canvasText, #0000 96%)
      )
      inset,
    0 2px 8px rgba(17, 17, 26, 0.06),
    0 1px 2px rgba(17, 17, 26, 0.04);
}

.slot-container {
  width: 100%;
  height: 100%;
  overflow: hidden;
  border-radius: inherit;
}

.effect--inline .slot-container {
  /* Keep label/icon fully visible inside compact button shells. */
  overflow: visible;
}

.filter {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  pointer-events: none;
}
</style>
