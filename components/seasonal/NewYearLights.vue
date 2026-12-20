<script lang="ts" setup>
const BULB_COUNT = 18;

const bulbs = Array.from({ length: BULB_COUNT }, (_, index) => {
  const t = (index + 0.5) / BULB_COUNT;
  const x = t * 1200;
  const sag = Math.sin(t * Math.PI) * 7;
  return {
    x,
    y: 5 + sag,
    delay: `${(index % 6) * 0.45}s`,
    tone: index % 3 === 0 ? "pine" : "gold",
  };
});
</script>

<template>
  <div
    class="new-year-lights pointer-events-none"
    aria-hidden="true"
  >
    <svg
      class="new-year-lights__svg"
      viewBox="0 0 1200 22"
      preserveAspectRatio="none"
      focusable="false"
    >
      <path
        class="new-year-lights__wire"
        d="M0 5 Q 300 14 600 12 T 1200 5"
        fill="none"
      />
      <g
        v-for="(bulb, index) in bulbs"
        :key="index"
      >
        <line
          class="new-year-lights__drop"
          :x1="bulb.x"
          y1="5"
          :x2="bulb.x"
          :y2="bulb.y"
        />
        <circle
          class="new-year-lights__bulb"
          :class="`new-year-lights__bulb--${bulb.tone}`"
          :cx="bulb.x"
          :cy="bulb.y + 2.4"
          r="2.15"
          :style="{ animationDelay: bulb.delay }"
        />
      </g>
    </svg>
  </div>
</template>

<style scoped>
.new-year-lights {
  position: fixed;
  top: 0;
  left: 0;
  right: 0;
  z-index: 35;
  height: 18px;
}

.new-year-lights__svg {
  display: block;
  width: 100%;
  height: 18px;
}

.new-year-lights__wire,
.new-year-lights__drop {
  stroke: hsl(36 18% 42% / 0.45);
  stroke-width: 0.7;
}

.new-year-lights__bulb {
  transform-origin: center;
  animation: new-year-twinkle 3.6s ease-in-out infinite;
}

.new-year-lights__bulb--gold {
  fill: hsl(42 62% 62%);
}

.new-year-lights__bulb--pine {
  fill: hsl(150 28% 38%);
}

:global(html.dark) .new-year-lights__wire,
:global(html.dark) .new-year-lights__drop {
  stroke: hsl(40 22% 72% / 0.38);
}

:global(html.dark) .new-year-lights__bulb--gold {
  fill: hsl(42 70% 68%);
}

:global(html.dark) .new-year-lights__bulb--pine {
  fill: hsl(148 32% 52%);
}

:global(html.reduce-motion) .new-year-lights__bulb {
  animation: none;
  opacity: 0.88;
}

@keyframes new-year-twinkle {
  0%,
  100% {
    opacity: 0.55;
  }
  50% {
    opacity: 1;
  }
}
</style>
