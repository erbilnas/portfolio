import { useSettings } from "~/composables/settings";
import {
  detectWebgl2,
  isReducedMotionActive,
  shouldUseWebglGlass,
} from "~/utils/liquid-glass-engine";

/**
 * Client-only WebGL glass availability. SSR and the first paint stay on CSS /
 * `LiquidGlass.vue`; WebGL mounts after hydration when the GPU path is allowed.
 */
export function useLiquidGlass() {
  const { reducedMotion } = useSettings();
  const ready = ref(false);
  const webgl2 = ref(false);
  const prefersReduced = ref(false);

  const sync = () => {
    if (!import.meta.client) {
      ready.value = false;
      webgl2.value = false;
      prefersReduced.value = false;
      return;
    }
    webgl2.value = detectWebgl2();
    prefersReduced.value = window.matchMedia(
      "(prefers-reduced-motion: reduce)",
    ).matches;
    ready.value = true;
  };

  onMounted(() => {
    sync();
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    const onChange = () => {
      prefersReduced.value = mq.matches;
    };
    mq.addEventListener("change", onChange);
    onUnmounted(() => mq.removeEventListener("change", onChange));
  });

  const reduced = computed(() =>
    isReducedMotionActive(reducedMotion.value, prefersReduced.value),
  );

  const enabled = computed(() =>
    shouldUseWebglGlass({
      client: ready.value,
      webgl2: webgl2.value,
      reducedMotion: reduced.value,
    }),
  );

  return { enabled, reduced, ready, webgl2 };
}
