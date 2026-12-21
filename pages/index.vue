<script lang="ts" setup>
import Welcome from "./welcome";

const AboutMe = defineAsyncComponent(() => import("./about-me"));

const Projects = defineLazyHydrationComponent(
  "visible",
  () => import("./projects"),
);
const Skills = defineLazyHydrationComponent(
  "visible",
  () => import("./skills"),
);
const Experience = defineLazyHydrationComponent(
  "visible",
  () => import("./experience"),
);
const AiTeam = defineAsyncComponent(() => import("./ai-team"));
const CurrentVibes = defineLazyHydrationComponent(
  "visible",
  () => import("./current-vibes"),
);
const Guestbook = defineLazyHydrationComponent(
  "visible",
  () => import("./guestbook"),
);
const FooterComponent = defineLazyHydrationComponent(
  "visible",
  () => import("./footer"),
);

const nuxtApp = useNuxtApp();
// SSR and the first hydration paint still include every section. Client-side
// returns to `/` skip the below-fold tree so Welcome can paint immediately.
const belowFoldReady = ref(import.meta.server || nuxtApp.isHydrating);

onMounted(() => {
  if (belowFoldReady.value) return;
  const reveal = () => {
    belowFoldReady.value = true;
  };
  if (typeof requestIdleCallback === "function") {
    requestIdleCallback(reveal, { timeout: 180 });
    return;
  }
  requestAnimationFrame(reveal);
});

const { title, description } = useSectionSeo();

useSeoMeta({
  title: () => title.value,
  description: () => description.value,
});
useHead({
  meta: [
    {
      name: "keywords",
      content:
        "Erbil Nas, Software Engineer, Web Development, Full Stack Developer, Portfolio, Video Games, Technology, Writing, Frontend Developer, Digital Showcase, Personal Website",
    },
  ],
});
</script>

<template>
  <Welcome />
  <template v-if="belowFoldReady">
    <AboutMe />
    <!-- rootMargin: hydrate before scroll so section CSS/JS are ready near fold -->
    <Projects :hydrate-on-visible="{ rootMargin: '320px 0px' }" />
    <Skills :hydrate-on-visible="{ rootMargin: '240px 0px' }" />
    <Experience :hydrate-on-visible="{ rootMargin: '240px 0px' }" />
    <AiTeam />
    <CurrentVibes :hydrate-on-visible="{ rootMargin: '480px 0px' }" />
    <Guestbook :hydrate-on-visible="{ rootMargin: '160px 0px' }" />
    <FooterComponent :hydrate-on-visible="{ rootMargin: '120px 0px' }" />
  </template>
</template>
