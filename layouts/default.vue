<template>
  <header class="sticky top-0 z-50 hidden h-1 w-full md:block">
    <Progress :model-value="scrollProgress" />
  </header>

  <main>
    <AdBlockWarning />
    <slot />
  </main>

  <Navbar />

  <ClientOnly>
    <SeasonalNewYearAtmosphere />
  </ClientOnly>
</template>

<script setup lang="ts">
const scrollProgress = ref(0);

const updateProgress = () => {
  if (typeof window === "undefined" || typeof document === "undefined") return;

  const height = document.documentElement.scrollHeight - window.innerHeight;
  scrollProgress.value = height > 0 ? (window.scrollY / height) * 100 : 0;
};

onMounted(() => {
  window.addEventListener("scroll", updateProgress, { passive: true });
  window.addEventListener("resize", updateProgress, { passive: true });
  updateProgress();
});

onUnmounted(() => {
  window.removeEventListener("scroll", updateProgress);
  window.removeEventListener("resize", updateProgress);
});
</script>
