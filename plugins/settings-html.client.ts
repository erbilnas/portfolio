export default defineNuxtPlugin((nuxtApp) => {
  const settings = useSettings();

  const applyHtmlClasses = () => {
    if (typeof document === "undefined") return;

    const html = document.documentElement;

    // Font size
    html.classList.remove("font-size-default", "font-size-large", "font-size-xlarge");
    html.classList.add(`font-size-${settings.fontSize.value}`);

    // Font family
    html.classList.remove("font-family-sans", "font-family-serif", "font-family-mono");
    html.classList.add(`font-family-${settings.fontFamily.value}`);

    // High contrast
    if (settings.highContrast.value) {
      html.classList.add("high-contrast");
    } else {
      html.classList.remove("high-contrast");
    }

    // Reduced motion
    if (settings.reducedMotion.value) {
      html.classList.add("reduce-motion");
    } else {
      html.classList.remove("reduce-motion");
    }

    if (settings.newYearThemeEnabled.value) {
      html.setAttribute("data-seasonal-theme", "new-year");
    } else {
      html.removeAttribute("data-seasonal-theme");
    }

    html.setAttribute("data-persona", settings.persona.value);

    if (settings.retroCrtEnabled.value) {
      html.setAttribute("data-secret-theme", "retro-crt");
    } else {
      html.removeAttribute("data-secret-theme");
    }
  };

  // Initial apply
  applyHtmlClasses();

  // Watch for changes
  watch(
    [
      settings.fontSize,
      settings.fontFamily,
      settings.highContrast,
      settings.reducedMotion,
      settings.newYearThemeEnabled,
      settings.persona,
      settings.retroCrtEnabled,
    ],
    applyHtmlClasses,
    { deep: true }
  );

  // Hydrate after mount so SSR markup and the first client render stay aligned.
  nuxtApp.hook("app:mounted", () => {
    settings.hydrateNewYearTheme();
    settings.hydrateUiSounds();
    settings.hydrateRetroCrt();
    settings.hydrateLiveSky();
    applyHtmlClasses();
  });

  // Wait until Nuxt is ready so stored persona cannot change the tree mid-hydration.
  onNuxtReady(() => {
    settings.hydratePersona();
    applyHtmlClasses();
  });
});
