<script setup lang="ts">
defineProps<{
  label: string;
}>();
</script>

<template>
  <NuxtLink
    to="/"
    class="inline-flex min-h-11 w-fit items-center text-sm text-neutral-700 transition-colors hover:text-neutral-950 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-neutral-400 focus-visible:ring-offset-2 focus-visible:ring-offset-white dark:text-neutral-200 dark:hover:text-white dark:focus-visible:ring-neutral-500 dark:focus-visible:ring-offset-black"
  >
    {{ label }}
  </NuxtLink>
</template>
