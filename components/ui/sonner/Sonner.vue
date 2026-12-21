<script setup lang="ts">
import { Toaster } from "vue-sonner";

const colorMode = useColorMode();
const theme = computed(() =>
  colorMode.value === "dark" ? "dark" : "light",
);
</script>

<template>
  <Toaster
    position="top-center"
    :theme="theme"
    :toast-options="{
      class:
        'liquid-glass-toast border border-neutral-950/10 bg-white/90 text-neutral-950 shadow-none backdrop-blur-md dark:border-white/15 dark:bg-neutral-950/90 dark:text-white',
      descriptionClass: 'text-neutral-600 dark:text-neutral-300',
    }"
  />
</template>
