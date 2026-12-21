import { useAtmosphere } from "~/composables/use-atmosphere";
import { useSettings } from "~/composables/settings";

export default defineNuxtPlugin(() => {
  const settings = useSettings();
  const { atmosphere, refreshAtmosphere } = useAtmosphere();

  const applyLiveSky = () => {
    if (typeof document === "undefined") return;
    const html = document.documentElement;
    const snapshot = atmosphere.value;
    const enabled =
      settings.liveSkyEnabled.value &&
      !settings.newYearThemeEnabled.value &&
      Boolean(snapshot);

    if (!enabled || !snapshot) {
      html.removeAttribute("data-live-sky");
      html.removeAttribute("data-live-weather");
      return;
    }

    html.setAttribute("data-live-sky", snapshot.phase);
    html.setAttribute("data-live-weather", snapshot.weather);
  };

  watch(
    [
      settings.liveSkyEnabled,
      settings.newYearThemeEnabled,
      atmosphere,
    ],
    applyLiveSky,
  );

  // app:mounted can run before page hydration; wait until Nuxt is ready.
  onNuxtReady(() => {
    settings.hydrateLiveSky();
    void refreshAtmosphere().then(applyLiveSky);
  });
});
