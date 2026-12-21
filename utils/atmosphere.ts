/** Visitor sky phase and simplified weather, with Sakarya as the fallback place. */

export const ATMOSPHERE_LATITUDE = 40.76;
export const ATMOSPHERE_LONGITUDE = 30.39;
export const ATMOSPHERE_CACHE_SECONDS = 15 * 60;
export const ATMOSPHERE_FETCH_TIMEOUT_MS = 4000;
export const LIVE_SKY_STORAGE_KEY = "settings-live-sky";
export const ATMOSPHERE_TIMEZONE = "Europe/Istanbul";

export type SkyPhase = "dawn" | "day" | "dusk" | "night";
export type SkyWeather = "clear" | "cloudy" | "rain" | "snow";
export type AtmosphereSource = "open-meteo" | "fallback";

export interface AtmosphereSnapshot {
  phase: SkyPhase;
  weather: SkyWeather;
  source: AtmosphereSource;
  observedAt: string;
  location?: string;
}

export interface AtmospherePlace {
  latitude?: number;
  longitude?: number;
  timezone?: string;
  location?: string;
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

/** Sky copy is client-only so SSR markup and the first client render match. */
export function canShowLiveSkyLine(
  clientReady: boolean,
  liveSkyEnabled: boolean,
  hasSnapshot: boolean,
  badge = false,
): boolean {
  return clientReady && hasSnapshot && (badge || liveSkyEnabled);
}

export function atmosphereIstanbulHour(date: Date): number {
  return Number.parseInt(ISTANBUL_HOUR.format(date), 10);
}

export function atmosphereHourInTimeZone(date: Date, timeZone: string): number {
  try {
    return Number.parseInt(
      new Intl.DateTimeFormat("en-GB", {
        timeZone,
        hour: "2-digit",
        hourCycle: "h23",
      }).format(date),
      10,
    );
  } catch {
    return atmosphereIstanbulHour(date);
  }
}

/** Clock-only phase used when sunrise/sunset are missing. */
export function phaseFromIstanbulHour(hour: number): SkyPhase {
  if (hour >= 6 && hour < 8) return "dawn";
  if (hour >= 8 && hour < 17) return "day";
  if (hour >= 17 && hour < 19) return "dusk";
  return "night";
}

export function offsetStamp(seconds: number): string {
  const sign = seconds >= 0 ? "+" : "-";
  const abs = Math.abs(Math.trunc(seconds));
  const hours = String(Math.floor(abs / 3600)).padStart(2, "0");
  const minutes = String(Math.floor((abs % 3600) / 60)).padStart(2, "0");
  return `${sign}${hours}:${minutes}`;
}

export function parseLocalDateTime(
  value: unknown,
  offset = ISTANBUL_OFFSET,
): Date | null {
  if (typeof value !== "string" || !value.trim()) return null;
  const trimmed = value.trim();
  const withSeconds = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(trimmed)
    ? `${trimmed}:00`
    : trimmed;
  const stamped = /Z$|[+-]\d{2}:\d{2}$/.test(withSeconds)
    ? withSeconds
    : `${withSeconds}${offset}`;
  const date = new Date(stamped);
  return Number.isNaN(date.getTime()) ? null : date;
}

export function parseIstanbulLocalDateTime(value: unknown): Date | null {
  return parseLocalDateTime(value, ISTANBUL_OFFSET);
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
  timeZone = ATMOSPHERE_TIMEZONE,
): SkyPhase {
  if (!sunrise || !sunset) {
    return phaseFromIstanbulHour(atmosphereHourInTimeZone(now, timeZone));
  }

  const t = now.getTime();
  const rise = sunrise.getTime();
  const set = sunset.getTime();
  if (Math.abs(t - rise) <= PHASE_WINDOW_MS) return "dawn";
  if (Math.abs(t - set) <= PHASE_WINDOW_MS) return "dusk";
  if (t > rise && t < set) return "day";
  return "night";
}

export function fallbackAtmosphere(
  now = new Date(),
  place?: AtmospherePlace,
): AtmosphereSnapshot {
  const timeZone = place?.timezone || ATMOSPHERE_TIMEZONE;
  const snapshot: AtmosphereSnapshot = {
    phase: phaseFromIstanbulHour(atmosphereHourInTimeZone(now, timeZone)),
    weather: "clear",
    source: "fallback",
    observedAt: now.toISOString(),
  };
  if (place?.location) snapshot.location = place.location;
  return snapshot;
}

function firstDailyTime(value: unknown, offset: string): Date | null {
  if (!Array.isArray(value) || value.length === 0) return null;
  return parseLocalDateTime(value[0], offset);
}

export function atmosphereFromOpenMeteo(
  payload: unknown,
  now = new Date(),
  place?: AtmospherePlace,
): AtmosphereSnapshot | null {
  if (!payload || typeof payload !== "object") return null;
  const data = payload as {
    current?: { weather_code?: unknown; weathercode?: unknown };
    daily?: { sunrise?: unknown; sunset?: unknown };
    utc_offset_seconds?: unknown;
    timezone?: unknown;
  };
  const code = data.current?.weather_code ?? data.current?.weathercode;
  if (code === undefined || code === null) return null;

  const offsetSeconds =
    typeof data.utc_offset_seconds === "number" &&
    Number.isFinite(data.utc_offset_seconds)
      ? data.utc_offset_seconds
      : 3 * 3600;
  const offset = offsetStamp(offsetSeconds);
  const timeZone =
    (typeof data.timezone === "string" && data.timezone) ||
    place?.timezone ||
    ATMOSPHERE_TIMEZONE;

  const snapshot: AtmosphereSnapshot = {
    phase: mapSkyPhase(
      now,
      firstDailyTime(data.daily?.sunrise, offset),
      firstDailyTime(data.daily?.sunset, offset),
      timeZone,
    ),
    weather: mapWeatherCode(code),
    source: "open-meteo",
    observedAt: now.toISOString(),
  };
  if (place?.location) snapshot.location = place.location;
  return snapshot;
}

export function openMeteoForecastUrl(place?: AtmospherePlace): string {
  const params = new URLSearchParams({
    latitude: String(place?.latitude ?? ATMOSPHERE_LATITUDE),
    longitude: String(place?.longitude ?? ATMOSPHERE_LONGITUDE),
    current: "weather_code,is_day",
    daily: "sunrise,sunset",
    timezone: "auto",
    forecast_days: "1",
  });
  return `https://api.open-meteo.com/v1/forecast?${params.toString()}`;
}

export async function resolveAtmosphere(options?: {
  now?: Date;
  fetchImpl?: typeof fetch;
  timeoutMs?: number;
  place?: AtmospherePlace;
}): Promise<AtmosphereSnapshot> {
  const now = options?.now ?? new Date();
  const fetchImpl = options?.fetchImpl ?? fetch;
  const timeoutMs = options?.timeoutMs ?? ATMOSPHERE_FETCH_TIMEOUT_MS;
  const place = options?.place;

  try {
    const response = await fetchImpl(openMeteoForecastUrl(place), {
      signal: AbortSignal.timeout(timeoutMs),
      headers: { Accept: "application/json" },
    });
    if (!response.ok) return fallbackAtmosphere(now, place);
    const payload = await response.json();
    return (
      atmosphereFromOpenMeteo(payload, now, place) ??
      fallbackAtmosphere(now, place)
    );
  } catch {
    return fallbackAtmosphere(now, place);
  }
}
