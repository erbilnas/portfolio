/** Visitor weather location: validate coords, keep cache keys coarse. */

export const PLACE_COORD_DECIMALS = 2;
export const DEFAULT_VISITOR_LATITUDE = 40.76;
export const DEFAULT_VISITOR_LONGITUDE = 30.39;
export const DEFAULT_VISITOR_LOCATION = "Sakarya";
export const DEFAULT_VISITOR_TIMEZONE = "Europe/Istanbul";
export const IP_GEO_TIMEOUT_MS = 1500;
export const QUERY_PLACE_MAX_DELTA_DEG = 1.5;

export type VisitorPlaceSource = "query" | "cdn" | "ip" | "default";

export interface VisitorPlace {
  latitude: number;
  longitude: number;
  location: string;
  timezone: string;
  source: VisitorPlaceSource;
}

export const DEFAULT_VISITOR_PLACE: VisitorPlace = {
  latitude: DEFAULT_VISITOR_LATITUDE,
  longitude: DEFAULT_VISITOR_LONGITUDE,
  location: DEFAULT_VISITOR_LOCATION,
  timezone: DEFAULT_VISITOR_TIMEZONE,
  source: "default",
};

export function roundCoord(value: number): number {
  const factor = 10 ** PLACE_COORD_DECIMALS;
  return Math.round(value * factor) / factor;
}

export function parseCoord(
  value: unknown,
  min: number,
  max: number,
): number | null {
  const numeric =
    typeof value === "number"
      ? value
      : typeof value === "string" && value.trim()
        ? Number(value)
        : Number.NaN;
  if (!Number.isFinite(numeric) || numeric < min || numeric > max) return null;
  return roundCoord(numeric);
}

export function parseLatLon(
  latitude: unknown,
  longitude: unknown,
): { latitude: number; longitude: number } | null {
  const lat = parseCoord(latitude, -90, 90);
  const lon = parseCoord(longitude, -180, 180);
  if (lat == null || lon == null) return null;
  return { latitude: lat, longitude: lon };
}

export function atmosphereCacheKey(latitude: number, longitude: number): string {
  return `${roundCoord(latitude).toFixed(PLACE_COORD_DECIMALS)}:${roundCoord(longitude).toFixed(PLACE_COORD_DECIMALS)}`;
}

export function coordsNear(
  left: { latitude: number; longitude: number },
  right: { latitude: number; longitude: number },
  maxDelta = QUERY_PLACE_MAX_DELTA_DEG,
): boolean {
  const lonDelta = Math.abs(left.longitude - right.longitude);
  const wrappedLon = Math.min(lonDelta, 360 - lonDelta);
  return (
    Math.abs(left.latitude - right.latitude) <= maxDelta &&
    wrappedLon <= maxDelta
  );
}

export function sanitizeLocationName(value: unknown): string | undefined {
  if (typeof value !== "string") return undefined;
  let decoded = value.trim();
  try {
    decoded = decodeURIComponent(decoded);
  } catch {
    // Keep the raw header when it is not URI-encoded.
  }
  const cleaned = decoded.replace(/[\u0000-\u001f\u007f]/g, "").trim();
  if (!cleaned) return undefined;
  return cleaned.slice(0, 64);
}

export function sanitizeTimeZone(value: unknown): string | undefined {
  if (typeof value !== "string") return undefined;
  const trimmed = value.trim();
  if (!/^[A-Za-z0-9_+\-/]+$/.test(trimmed) || trimmed.length > 64) {
    return undefined;
  }
  try {
    Intl.DateTimeFormat("en-GB", { timeZone: trimmed }).format(new Date());
    return trimmed;
  } catch {
    return undefined;
  }
}

export function isPrivateIp(ip: string): boolean {
  const value = ip.trim().toLowerCase();
  if (!value || value === "unknown") return true;
  if (value === "::1" || value === "0:0:0:0:0:0:0:1") return true;
  if (value.startsWith("fe80:") || value.startsWith("fc") || value.startsWith("fd")) {
    return true;
  }
  const mapped = value.startsWith("::ffff:") ? value.slice(7) : value;
  const parts = mapped.split(".").map((part) => Number(part));
  if (parts.length !== 4 || parts.some((part) => !Number.isInteger(part))) {
    return false;
  }
  const [a, b] = parts;
  if (a === 10 || a === 127 || a === 0) return true;
  if (a === 192 && b === 168) return true;
  if (a === 172 && b >= 16 && b <= 31) return true;
  if (a === 169 && b === 254) return true;
  return false;
}

export function placeFromIpWhois(payload: unknown): VisitorPlace | null {
  if (!payload || typeof payload !== "object") return null;
  const data = payload as {
    success?: unknown;
    latitude?: unknown;
    longitude?: unknown;
    city?: unknown;
    timezone?: { id?: unknown } | string;
  };
  if (data.success === false) return null;
  const coords = parseLatLon(data.latitude, data.longitude);
  if (!coords) return null;
  const timezoneRaw =
    typeof data.timezone === "string"
      ? data.timezone
      : data.timezone && typeof data.timezone === "object"
        ? data.timezone.id
        : undefined;
  return {
    ...coords,
    location: sanitizeLocationName(data.city) ?? DEFAULT_VISITOR_LOCATION,
    timezone: sanitizeTimeZone(timezoneRaw) ?? DEFAULT_VISITOR_TIMEZONE,
    source: "ip",
  };
}
