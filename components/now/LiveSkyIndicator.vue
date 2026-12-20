<script setup lang="ts">
import { useAtmosphere } from "~/composables/use-atmosphere";
import { useSettings } from "~/composables/settings";

const { t } = useI18n();
const { liveSkyEnabled } = useSettings();
const { atmosphere, refreshAtmosphere } = useAtmosphere();

onMounted(() => {
  void refreshAtmosphere();
});

const label = computed(() => {
  const snapshot = atmosphere.value;
  if (!liveSkyEnabled.value || !snapshot) return "";
  return t("now.skyLine", {
    phase: t(`now.sky.${snapshot.phase}`),
    weather: t(`now.weather.${snapshot.weather}`),
  });
});
</script>

<template>
  <p
    v-if="label"
    class="text-sm text-neutral-500 dark:text-neutral-400"
  >
    {{ label }}
  </p>
</template>
