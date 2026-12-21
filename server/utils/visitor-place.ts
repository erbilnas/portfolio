import { clientIpFromProxyHeaders } from "./guestbook-sanitize.mjs";
import {
  DEFAULT_VISITOR_PLACE,
  IP_GEO_TIMEOUT_MS,
  isPrivateIp,
  parseLatLon,
  placeFromIpWhois,
  sanitizeLocationName,
  sanitizeTimeZone,
  type VisitorPlace,
} from "../../utils/visitor-place";

const ipPlaceCache = new Map<string, { expiresAt: number; place: VisitorPlace }>();
const IP_PLACE_TTL_MS = 15 * 60 * 1000;

function visitorIp(event: Parameters<typeof getHeader>[0]): string {
  return clientIpFromProxyHeaders({
    xRealIp: getHeader(event, "x-real-ip"),
    xForwardedFor: getHeader(event, "x-forwarded-for"),
    socketIp: getRequestIP(event),
  });
}

async function lookupIpPlace(ip: string): Promise<VisitorPlace | null> {
  const cached = ipPlaceCache.get(ip);
  if (cached && cached.expiresAt > Date.now()) return cached.place;

  try {
    const response = await fetch(`https://ipwho.is/${encodeURIComponent(ip)}`, {
      signal: AbortSignal.timeout(IP_GEO_TIMEOUT_MS),
      headers: { Accept: "application/json" },
    });
    if (!response.ok) return null;
    const place = placeFromIpWhois(await response.json());
    if (!place) return null;
    ipPlaceCache.set(ip, { expiresAt: Date.now() + IP_PLACE_TTL_MS, place });
    return place;
  } catch {
    return null;
  }
}

export async function resolveVisitorPlace(
  event: Parameters<typeof getHeader>[0],
): Promise<VisitorPlace> {
  const query = getQuery(event);
  const queryCoords = parseLatLon(query.lat, query.lon);
  if (queryCoords) {
    return {
      ...queryCoords,
      location: sanitizeLocationName(getHeader(event, "cf-ipcity")) ?? "",
      timezone:
        sanitizeTimeZone(getHeader(event, "cf-timezone")) ??
        DEFAULT_VISITOR_PLACE.timezone,
      source: "query",
    };
  }

  const cdnCoords = parseLatLon(
    getHeader(event, "cf-iplatitude"),
    getHeader(event, "cf-iplongitude"),
  );
  if (cdnCoords) {
    return {
      ...cdnCoords,
      location:
        sanitizeLocationName(getHeader(event, "cf-ipcity")) ??
        DEFAULT_VISITOR_PLACE.location,
      timezone:
        sanitizeTimeZone(getHeader(event, "cf-timezone")) ??
        DEFAULT_VISITOR_PLACE.timezone,
      source: "cdn",
    };
  }

  const ip = visitorIp(event);
  if (!isPrivateIp(ip)) {
    const fromIp = await lookupIpPlace(ip);
    if (fromIp) return fromIp;
  }

  return DEFAULT_VISITOR_PLACE;
}
