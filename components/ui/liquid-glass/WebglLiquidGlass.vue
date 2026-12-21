<template>
  <LiquidGlass
    v-if="!enabled"
    :radius="radius"
    :border="border"
    :lightness="lightness"
    :displace="displace"
    :blend="blend"
    :x-channel="xChannel"
    :y-channel="yChannel"
    :alpha="alpha"
    :blur="blur"
    :r-offset="rOffset"
    :g-offset="gOffset"
    :b-offset="bOffset"
    :scale="scale"
    :frost="frost"
    :layout="layout"
    :class="props.class"
    :container-class="containerClass"
  >
    <slot />
  </LiquidGlass>
  <div
    v-else
    data-glass-host=""
    :class="[
      layout === 'inline' ? 'relative inline-flex max-w-full' : 'relative',
      containerClass,
    ]"
    :style="{ borderRadius: `${radius}px` }"
  >
    <GlassLayer
      :material="material"
      :tint="tint"
      :blur="glassBlur"
      :swell="swell"
      :pull="pull"
    />
    <div :class="['relative z-10', props.class]">
      <slot />
    </div>
  </div>
</template>

<script setup lang="ts">
import type { HTMLAttributes } from "vue";
import LiquidGlass from "@/components/ui/liquid-glass/LiquidGlass.vue";
import GlassLayer from "@/components/ui/liquid-glass/GlassLayer.vue";
import { useLiquidGlass } from "~/composables/use-liquid-glass";
import type { GlassMaterial } from "~/utils/liquid-glass/glass-layer";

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
  layout?: "fixed" | "inline";
  class?: HTMLAttributes["class"];
  containerClass?: HTMLAttributes["class"];
  material?: GlassMaterial;
  tint?: number;
  glassBlur?: number;
  swell?: boolean;
  pull?: boolean;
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
  material: "clear",
  tint: 0.55,
  glassBlur: 8,
  swell: false,
  pull: false,
});

const { enabled } = useLiquidGlass();
</script>
