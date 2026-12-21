import { describe, expect, test } from "bun:test";
import {
  atmosphereFromOpenMeteo,
  canShowLiveSkyLine,
  fallbackAtmosphere,
  mapSkyPhase,
  mapWeatherCode,
  parseIstanbulLocalDateTime,
  phaseFromIstanbulHour,
  resolveAtmosphere,
} from "./atmosphere";

describe("mapWeatherCode", () => {
  test("maps WMO codes onto the four simplified buckets", () => {
    expect(mapWeatherCode(0)).toBe("clear");
    expect(mapWeatherCode(1)).toBe("clear");
    expect(mapWeatherCode(2)).toBe("cloudy");
    expect(mapWeatherCode(3)).toBe("cloudy");
    expect(mapWeatherCode(45)).toBe("cloudy");
    expect(mapWeatherCode(61)).toBe("rain");
    expect(mapWeatherCode(80)).toBe("rain");
    expect(mapWeatherCode(95)).toBe("rain");
    expect(mapWeatherCode(71)).toBe("snow");
    expect(mapWeatherCode(85)).toBe("snow");
  });

  test("treats unknown codes as cloudy and missing codes as clear", () => {
    expect(mapWeatherCode(4)).toBe("cloudy");
    expect(mapWeatherCode("nope")).toBe("clear");
  });
});

describe("sky phase", () => {
  test("uses Istanbul clock hours when sunrise is unavailable", () => {
    expect(phaseFromIstanbulHour(6)).toBe("dawn");
    expect(phaseFromIstanbulHour(12)).toBe("day");
    expect(phaseFromIstanbulHour(18)).toBe("dusk");
    expect(phaseFromIstanbulHour(22)).toBe("night");
    expect(phaseFromIstanbulHour(3)).toBe("night");
  });

  test("uses sunrise and sunset windows when they are present", () => {
    const sunrise = parseIstanbulLocalDateTime("2026-12-20T08:22");
    const sunset = parseIstanbulLocalDateTime("2026-12-20T17:38");
    expect(sunrise).not.toBeNull();
    expect(sunset).not.toBeNull();

    expect(
      mapSkyPhase(new Date("2026-12-20T05:22:00.000Z"), sunrise, sunset),
    ).toBe("dawn");
    expect(
      mapSkyPhase(new Date("2026-12-20T10:00:00.000Z"), sunrise, sunset),
    ).toBe("day");
    expect(
      mapSkyPhase(new Date("2026-12-20T14:38:00.000Z"), sunrise, sunset),
    ).toBe("dusk");
    expect(
      mapSkyPhase(new Date("2026-12-20T20:00:00.000Z"), sunrise, sunset),
    ).toBe("night");
  });
});

describe("fallbackAtmosphere", () => {
  test("returns clock phase and clear weather", () => {
    const snapshot = fallbackAtmosphere(new Date("2026-12-20T20:10:00.000Z"));
    expect(snapshot.phase).toBe("night");
    expect(snapshot.weather).toBe("clear");
    expect(snapshot.source).toBe("fallback");
  });
});

describe("atmosphereFromOpenMeteo", () => {
  const now = new Date("2026-12-20T10:00:00.000Z");

  test("reads current weather and daily sun times", () => {
    const snapshot = atmosphereFromOpenMeteo(
      {
        current: { weather_code: 61 },
        daily: {
          sunrise: ["2026-12-20T08:22"],
          sunset: ["2026-12-20T17:38"],
        },
      },
      now,
    );
    expect(snapshot).toEqual({
      phase: "day",
      weather: "rain",
      source: "open-meteo",
      observedAt: now.toISOString(),
    });
  });

  test("returns null when the payload has no weather code", () => {
    expect(atmosphereFromOpenMeteo({ current: {} }, now)).toBeNull();
    expect(atmosphereFromOpenMeteo(null, now)).toBeNull();
  });
});

describe("resolveAtmosphere", () => {
  const now = new Date("2026-12-20T10:00:00.000Z");

  test("returns mapped Open-Meteo data on success", async () => {
    const snapshot = await resolveAtmosphere({
      now,
      fetchImpl: async () =>
        new Response(
          JSON.stringify({
            current: { weather_code: 3 },
            daily: {
              sunrise: ["2026-12-20T08:22"],
              sunset: ["2026-12-20T17:38"],
            },
          }),
          { status: 200 },
        ),
    });
    expect(snapshot.source).toBe("open-meteo");
    expect(snapshot.weather).toBe("cloudy");
    expect(snapshot.phase).toBe("day");
  });

  test("falls back to time of day when upstream times out", async () => {
    const snapshot = await resolveAtmosphere({
      now,
      timeoutMs: 20,
      fetchImpl: (_url, init) =>
        new Promise((_resolve, reject) => {
          init?.signal?.addEventListener("abort", () => {
            reject(new DOMException("Aborted", "AbortError"));
          });
        }),
    });
    expect(snapshot).toEqual(fallbackAtmosphere(now));
  });

  test("falls back when upstream returns an error status", async () => {
    const snapshot = await resolveAtmosphere({
      now,
      fetchImpl: async () => new Response("nope", { status: 503 }),
    });
    expect(snapshot.source).toBe("fallback");
    expect(snapshot.weather).toBe("clear");
  });
});

describe("canShowLiveSkyLine", () => {
  test("stays hidden until the client is ready with sky data", () => {
    expect(canShowLiveSkyLine(false, true, true)).toBe(false);
    expect(canShowLiveSkyLine(true, false, true)).toBe(false);
    expect(canShowLiveSkyLine(true, true, false)).toBe(false);
    expect(canShowLiveSkyLine(true, true, true)).toBe(true);
    expect(canShowLiveSkyLine(true, false, true, true)).toBe(true);
    expect(canShowLiveSkyLine(false, false, true, true)).toBe(false);
  });
});
