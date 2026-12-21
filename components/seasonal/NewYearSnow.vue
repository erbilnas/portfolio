<script lang="ts" setup>
import {
  snowDevicePixelRatio,
  snowFlakeCount,
  snowMotionStep,
  snowUsesMobileThrottle,
  SNOW_MOBILE_FRAME_MS,
} from "~/utils/new-year-snow";

interface Flake {
  x: number;
  y: number;
  r: number;
  speed: number;
  drift: number;
  phase: number;
  opacity: number;
}

const canvasRef = ref<HTMLCanvasElement | null>(null);

let frame = 0;
let flakes: Flake[] = [];
let width = 0;
let height = 0;
let running = false;
let lastFrameAt = 0;
let mobileThrottle = false;
let onscreen = true;
let observer: IntersectionObserver | null = null;

const makeFlake = (randomY: boolean): Flake => ({
  x: Math.random() * width,
  y: randomY ? Math.random() * height : -8,
  r: 0.7 + Math.random() * 1.3,
  speed: 0.22 + Math.random() * 0.38,
  drift: 0.12 + Math.random() * 0.22,
  phase: Math.random() * Math.PI * 2,
  opacity: 0.18 + Math.random() * 0.28,
});

const syncFlakes = () => {
  const count = snowFlakeCount(width);
  if (flakes.length === count) {
    return;
  }
  if (flakes.length < count) {
    flakes = flakes.concat(
      Array.from({ length: count - flakes.length }, () => makeFlake(true)),
    );
    return;
  }
  flakes = flakes.slice(0, count);
};

const resize = () => {
  const canvas = canvasRef.value;
  if (!canvas) return;
  const dpr = snowDevicePixelRatio(window.devicePixelRatio || 1);
  width = window.innerWidth;
  height = window.innerHeight;
  mobileThrottle = snowUsesMobileThrottle(width);
  canvas.width = Math.floor(width * dpr);
  canvas.height = Math.floor(height * dpr);
  canvas.style.width = `${width}px`;
  canvas.style.height = `${height}px`;
  const ctx = canvas.getContext("2d");
  ctx?.setTransform(dpr, 0, 0, dpr, 0, 0);
  syncFlakes();
};

const paint = (step: number) => {
  const canvas = canvasRef.value;
  const ctx = canvas?.getContext("2d");
  if (!canvas || !ctx) return;

  ctx.clearRect(0, 0, width, height);
  const dark = document.documentElement.classList.contains("dark");
  ctx.fillStyle = dark ? "rgba(255, 248, 236, 1)" : "rgba(118, 108, 90, 1)";

  for (const flake of flakes) {
    flake.phase += 0.01 * step;
    flake.y += flake.speed * step;
    flake.x += Math.sin(flake.phase) * flake.drift * step;
    if (flake.y > height + 6) {
      Object.assign(flake, makeFlake(false));
    }
    if (flake.x < -6) flake.x = width + 6;
    if (flake.x > width + 6) flake.x = -6;

    ctx.globalAlpha = flake.opacity;
    ctx.beginPath();
    ctx.arc(flake.x, flake.y, flake.r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
};

const tick = (now: number) => {
  if (!running) return;
  frame = window.requestAnimationFrame(tick);
  if (mobileThrottle && now - lastFrameAt < SNOW_MOBILE_FRAME_MS) {
    return;
  }
  const step = mobileThrottle
    ? snowMotionStep(lastFrameAt ? now - lastFrameAt : SNOW_MOBILE_FRAME_MS)
    : 1;
  lastFrameAt = now;
  paint(step);
};

const start = () => {
  if (running || document.hidden || !onscreen) return;
  running = true;
  lastFrameAt = 0;
  frame = window.requestAnimationFrame(tick);
};

const stop = () => {
  running = false;
  if (frame) window.cancelAnimationFrame(frame);
  frame = 0;
};

const onVisibility = () => {
  if (document.hidden) stop();
  else start();
};

onMounted(() => {
  resize();
  flakes = Array.from({ length: snowFlakeCount(width) }, () => makeFlake(true));
  start();
  window.addEventListener("resize", resize, { passive: true });
  document.addEventListener("visibilitychange", onVisibility);
  if (canvasRef.value && "IntersectionObserver" in window) {
    observer = new IntersectionObserver(([entry]) => {
      onscreen = Boolean(entry?.isIntersecting);
      if (onscreen) start();
      else stop();
    });
    observer.observe(canvasRef.value);
  }
});

onUnmounted(() => {
  stop();
  observer?.disconnect();
  observer = null;
  window.removeEventListener("resize", resize);
  document.removeEventListener("visibilitychange", onVisibility);
});
</script>

<template>
  <canvas
    ref="canvasRef"
    class="new-year-snow pointer-events-none"
    aria-hidden="true"
  />
</template>

<style scoped>
.new-year-snow {
  position: fixed;
  inset: 0;
  z-index: 34;
}
</style>
