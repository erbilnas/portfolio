<script lang="ts" setup>
import { useSettings } from "~/composables/settings";
import NewYearLights from "./NewYearLights.vue";
import NewYearSnow from "./NewYearSnow.vue";

const { newYearThemeEnabled, reducedMotion } = useSettings();
</script>

<template>
  <div
    v-if="newYearThemeEnabled"
    class="contents"
  >
    <NewYearLights />
    <NewYearSnow v-if="!reducedMotion" />
  </div>
</template>
