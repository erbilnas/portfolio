<script setup lang="ts">
const { t } = useI18n();

const sites = computed(() => [
  {
    href: "https://scripts.erbilnas.com/",
    name: t("welcome.sitesScripts"),
    kicker: t("welcome.sitesNew"),
    label: t("welcome.sitesScriptsAria"),
  },
  {
    href: "https://skills.erbilnas.com/",
    name: t("welcome.sitesSkills"),
    kicker: "",
    label: t("welcome.sitesSkillsAria"),
  },
]);

const linkClass =
  "inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1 text-sm text-muted-foreground transition-[color,background-color] duration-150 ease-out hover:bg-foreground/[0.06] hover:text-foreground focus-visible:bg-foreground/[0.06] focus-visible:text-foreground focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-foreground/30 active:scale-[0.98] dark:hover:bg-foreground/[0.08] dark:focus-visible:bg-foreground/[0.08]";
</script>

<template>
  <nav :aria-label="t('welcome.sitesLabel')">
    <ul class="flex flex-wrap items-center justify-center gap-1">
      <li v-for="site in sites" :key="site.href">
        <a
          :href="site.href"
          target="_blank"
          rel="noopener noreferrer"
          :aria-label="site.label"
          :class="linkClass"
        >
          <span v-if="site.kicker">{{ site.kicker }}</span>
          <span class="font-medium text-foreground">{{ site.name }}</span>
          <span aria-hidden="true">↗</span>
        </a>
      </li>
    </ul>
  </nav>
</template>
