import {
  formatIstanbulClock,
  formatIstanbulDate,
} from "~/utils/istanbul-clock";

/** Live Istanbul clock. Ticks only after mount so SSR markup stays stable. */
export const useIstanbulClock = () => {
  const { locale } = useI18n();
  const now = ref<Date | null>(null);
  let timer: ReturnType<typeof setInterval> | undefined;

  const clock = computed(() =>
    now.value ? formatIstanbulClock(now.value, locale.value) : "",
  );
  const dateLabel = computed(() =>
    now.value ? formatIstanbulDate(now.value, locale.value) : "",
  );

  onMounted(() => {
    const tick = () => {
      now.value = new Date();
    };
    tick();
    timer = setInterval(tick, 1000);
  });

  onUnmounted(() => {
    if (timer) clearInterval(timer);
  });

  return { now, clock, dateLabel };
};
