import {
  isSkyPhase,
  isSkyWeather,
  type AtmosphereSnapshot,
} from "~/utils/atmosphere";

const atmosphere = ref<AtmosphereSnapshot | null>(null);
let pending: Promise<void> | null = null;
let loaded = false;

function isSnapshot(value: unknown): value is AtmosphereSnapshot {
  if (!value || typeof value !== "object") return false;
  const snapshot = value as AtmosphereSnapshot;
  if (snapshot.location != null && typeof snapshot.location !== "string") {
    return false;
  }
  return isSkyPhase(snapshot.phase) && isSkyWeather(snapshot.weather);
}

async function loadAtmosphere() {
  if (loaded && atmosphere.value) return;
  if (pending) return pending;
  pending = $fetch<AtmosphereSnapshot>("/api/atmosphere")
    .then((payload) => {
      if (isSnapshot(payload)) {
        atmosphere.value = payload;
        loaded = true;
      }
    })
    .catch(() => {
      // Keep the page usable if the atmosphere endpoint is unavailable.
    })
    .finally(() => {
      pending = null;
    });
  return pending;
}

export function useAtmosphere() {
  return {
    atmosphere: computed(() => atmosphere.value),
    refreshAtmosphere: loadAtmosphere,
  };
}
