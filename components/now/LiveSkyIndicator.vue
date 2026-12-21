<script setup lang="ts">
import { useAtmosphere } from "~/composables/use-atmosphere";
import { useSettings } from "~/composables/settings";
import { canShowLiveSkyLine } from "~/utils/atmosphere";

const props = withDefaults(
  defineProps<{
    badge?: boolean;
  }>(),
  { badge: false },
);

const { t } = useI18n();
const { liveSkyEnabled } = useSettings();
const { atmosphere, refreshAtmosphere } = useAtmosphere();
// SSR and the first client render must stay empty: app:mounted can populate
// atmosphere and live-sky prefs before this page hydrates.
const clientReady = ref(false);

onMounted(() => {
  clientReady.value = true;
  void refreshAtmosphere();
});

const snapshot = computed(() => atmosphere.value);

const label = computed(() => {
  if (
    !canShowLiveSkyLine(
      clientReady.value,
      liveSkyEnabled.value,
      Boolean(snapshot.value),
      props.badge,
    ) ||
    !snapshot.value
  ) {
    return "";
  }
  const phase = t(`now.sky.${snapshot.value.phase}`);
  const weather = t(`now.weather.${snapshot.value.weather}`);
  const location = snapshot.value.location?.trim();
  if (location) {
    return t("now.skyLineAt", { phase, weather, location });
  }
  return t("now.skyLine", { phase, weather });
});
</script>

<template>
  <p
    v-if="label && !badge"
    class="text-sm text-neutral-700 dark:text-neutral-200"
  >
    {{ label }}
  </p>
  <p
    v-else-if="label && badge"
    class="inline-flex items-center gap-2 text-sm text-neutral-800 dark:text-neutral-100"
  >
    <span
      class="size-1.5 rounded-full bg-neutral-950 dark:bg-white"
      aria-hidden="true"
    />
    {{ label }}
  </p>
</template>
