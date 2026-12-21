import { describe, expect, test } from "bun:test";
import {
  atmosphereCacheKey,
  coordsNear,
  isPrivateIp,
  parseLatLon,
  placeFromIpWhois,
  sanitizeLocationName,
} from "./visitor-place";

describe("parseLatLon", () => {
  test("rounds valid coordinates to two decimals", () => {
    expect(parseLatLon("38.89511", "-77.03637")).toEqual({
      latitude: 38.9,
      longitude: -77.04,
    });
  });

  test("rejects out-of-range, empty, and non-numeric values", () => {
    expect(parseLatLon(91, 0)).toBeNull();
    expect(parseLatLon(0, 181)).toBeNull();
    expect(parseLatLon("nope", 10)).toBeNull();
    expect(parseLatLon("", "")).toBeNull();
    expect(parseLatLon(undefined, 12)).toBeNull();
  });
});

describe("atmosphereCacheKey", () => {
  test("uses the rounded coordinate bucket", () => {
    expect(atmosphereCacheKey(38.895, -77.036)).toBe("38.90:-77.04");
    expect(atmosphereCacheKey(38.9, -77.04)).toBe("38.90:-77.04");
  });
});

describe("coordsNear", () => {
  test("accepts a nearby refinement and rejects a distant spoof", () => {
    expect(
      coordsNear(
        { latitude: 38.9, longitude: -77.04 },
        { latitude: 38.91, longitude: -77.02 },
      ),
    ).toBe(true);
    expect(
      coordsNear(
        { latitude: 35.68, longitude: 139.69 },
        { latitude: 40.76, longitude: 30.39 },
      ),
    ).toBe(false);
  });
});

describe("isPrivateIp", () => {
  test("treats local and reserved addresses as private", () => {
    expect(isPrivateIp("127.0.0.1")).toBe(true);
    expect(isPrivateIp("10.0.0.8")).toBe(true);
    expect(isPrivateIp("192.168.1.20")).toBe(true);
    expect(isPrivateIp("172.16.0.1")).toBe(true);
    expect(isPrivateIp("::1")).toBe(true);
    expect(isPrivateIp("unknown")).toBe(true);
  });

  test("allows public addresses", () => {
    expect(isPrivateIp("3.41.220.78")).toBe(false);
    expect(isPrivateIp("8.8.8.8")).toBe(false);
  });
});

describe("sanitizeLocationName", () => {
  test("decodes and trims a city label", () => {
    expect(sanitizeLocationName("  Washington  ")).toBe("Washington");
    expect(sanitizeLocationName("S%C3%A3o%20Paulo")).toBe("São Paulo");
  });
});

describe("placeFromIpWhois", () => {
  test("reads city coordinates from a successful payload", () => {
    expect(
      placeFromIpWhois({
        success: true,
        city: "Washington",
        latitude: 38.8951121,
        longitude: -77.0363706,
        timezone: { id: "America/New_York" },
      }),
    ).toEqual({
      latitude: 38.9,
      longitude: -77.04,
      location: "Washington",
      timezone: "America/New_York",
      source: "ip",
    });
  });

  test("returns null when lookup fails", () => {
    expect(placeFromIpWhois({ success: false })).toBeNull();
    expect(placeFromIpWhois(null)).toBeNull();
  });
});
