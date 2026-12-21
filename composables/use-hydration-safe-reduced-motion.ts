import { useSettings } from "~/composables/settings";
import { reducedMotionForHydration } from "~/utils/hydration-safe-reduced-motion";

export function useHydrationSafeReducedMotion() {
  const { reducedMotion } = useSettings();
  const clientReady = ref(false);

  onMounted(() => {
    clientReady.value = true;
  });

  return computed(() =>
    reducedMotionForHydration(clientReady.value, reducedMotion.value),
  );
}
