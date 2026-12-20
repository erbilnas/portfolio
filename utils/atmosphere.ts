/** Istanbul / Sakarya sky phase and simplified weather. */

export const ATMOSPHERE_LATITUDE = 40.76;
export const ATMOSPHERE_LONGITUDE = 30.39;
export const ATMOSPHERE_CACHE_SECONDS = 15 * 60;
export const ATMOSPHERE_FETCH_TIMEOUT_MS = 4000;
export const LIVE_SKY_STORAGE_KEY = "settings-live-sky";

export type SkyPhase = "dawn" | "day" | "dusk" | "night";
export type SkyWeather = "clear" | "cloudy" | "rain" | "snow";
export type AtmosphereSource = "open-meteo" | "fallback";

export interface AtmosphereSnapshot {
  phase: SkyPhase;
  weather: SkyWeather;
  source: AtmosphereSource;
  observedAt: string;
}

const ISTANBUL_OFFSET = "+03:00";
const PHASE_WINDOW_MS = 50 * 60 * 1000;

const ISTANBUL_HOUR = new Intl.DateTimeFormat("en-GB", {
  timeZone: "Europe/Istanbul",
  hour: "2-digit",
  hourCycle: "h23",
});

export function isSkyPhase(value: unknown): value is SkyPhase {
  return (
    value === "dawn" || value === "day" || value === "dusk" || value === "night"
  );
}

export function isSkyWeather(value: unknown): value is SkyWeather {
  return (
    value === "clear" ||
    value === "cloudy" ||
    value === "rain" ||
    value === "snow"
  );
}

export function atmosphereIstanbulHour(date: Date): number {
  return Number.parseInt(ISTANBUL_HOUR.format(date), 10);
}

/** Clock-only phase used when sunrise/sunset are missing. */
export function phaseFromIstanbulHour(hour: number): SkyPhase {
  if (hour >= 6 && hour < 8) return "dawn";
  if (hour >= 8 && hour < 17) return "day";
  if (hour >= 17 && hour < 19) return "dusk";
  return "night";
}

export function parseIstanbulLocalDateTime(value: unknown): Date | null {
  if (typeof value !== "string" || !value.trim()) return null;
  const trimmed = value.trim();
  const withSeconds = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(trimmed)
    ? `${trimmed}:00`
    : trimmed;
  const stamped = /Z$|[+-]\d{2}:\d{2}$/.test(withSeconds)
    ? withSeconds
    : `${withSeconds}${ISTANBUL_OFFSET}`;
  const date = new Date(stamped);
  return Number.isNaN(date.getTime()) ? null : date;
}

export function mapWeatherCode(code: unknown): SkyWeather {
  const value = typeof code === "number" ? code : Number(code);
  if (!Number.isFinite(value)) return "clear";
  if (value === 0 || value === 1) return "clear";
  if ((value >= 71 && value <= 77) || value === 85 || value === 86) {
    return "snow";
  }
  if (
    (value >= 51 && value <= 67) ||
    (value >= 80 && value <= 82) ||
    (value >= 95 && value <= 99)
  ) {
    return "rain";
  }
  return "cloudy";
}

export function mapSkyPhase(
  now: Date,
  sunrise?: Date | null,
  sunset?: Date | null,
): SkyPhase {
  if (!sunrise || !sunset) {
    return phaseFromIstanbulHour(atmosphereIstanbulHour(now));
  }

  const t = now.getTime();
  const rise = sunrise.getTime();
  const set = sunset.getTime();
  if (Math.abs(t - rise) <= PHASE_WINDOW_MS) return "dawn";
  if (Math.abs(t - set) <= PHASE_WINDOW_MS) return "dusk";
  if (t > rise && t < set) return "day";
  return "night";
}

export function fallbackAtmosphere(now = new Date()): AtmosphereSnapshot {
  return {
    phase: phaseFromIstanbulHour(atmosphereIstanbulHour(now)),
    weather: "clear",
    source: "fallback",
    observedAt: now.toISOString(),
  };
}

function firstDailyTime(value: unknown): Date | null {
  if (!Array.isArray(value) || value.length === 0) return null;
  return parseIstanbulLocalDateTime(value[0]);
}

export function atmosphereFromOpenMeteo(
  payload: unknown,
  now = new Date(),
): AtmosphereSnapshot | null {
  if (!payload || typeof payload !== "object") return null;
  const data = payload as {
    current?: { weather_code?: unknown; weathercode?: unknown };
    daily?: { sunrise?: unknown; sunset?: unknown };
  };
  const code = data.current?.weather_code ?? data.current?.weathercode;
  if (code === undefined || code === null) return null;

  return {
    phase: mapSkyPhase(
      now,
      firstDailyTime(data.daily?.sunrise),
      firstDailyTime(data.daily?.sunset),
    ),
    weather: mapWeatherCode(code),
    source: "open-meteo",
    observedAt: now.toISOString(),
  };
}

export function openMeteoForecastUrl(): string {
  const params = new URLSearchParams({
    latitude: String(ATMOSPHERE_LATITUDE),
    longitude: String(ATMOSPHERE_LONGITUDE),
    current: "weather_code,is_day",
    daily: "sunrise,sunset",
    timezone: "Europe/Istanbul",
    forecast_days: "1",
  });
  return `https://api.open-meteo.com/v1/forecast?${params.toString()}`;
}

export async function resolveAtmosphere(options?: {
  now?: Date;
  fetchImpl?: typeof fetch;
  timeoutMs?: number;
}): Promise<AtmosphereSnapshot> {
  const now = options?.now ?? new Date();
  const fetchImpl = options?.fetchImpl ?? fetch;
  const timeoutMs = options?.timeoutMs ?? ATMOSPHERE_FETCH_TIMEOUT_MS;

  try {
    const response = await fetchImpl(openMeteoForecastUrl(), {
      signal: AbortSignal.timeout(timeoutMs),
      headers: { Accept: "application/json" },
    });
    if (!response.ok) return fallbackAtmosphere(now);
    const payload = await response.json();
    return atmosphereFromOpenMeteo(payload, now) ?? fallbackAtmosphere(now);
  } catch {
    return fallbackAtmosphere(now);
  }
}
