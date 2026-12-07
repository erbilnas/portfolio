export const NAME_MAX = 40;
export const NOTE_MAX = 120;
export const RATE_WINDOW_MS = 15 * 60 * 1000;
/** Shared cap across all clients in the same window, so unique spoofed IPs cannot flood pending entries. */
export const GLOBAL_SIGN_MAX = 20;

export function stripTags(value) {
  return String(value ?? "").replace(/<[^>]*>/g, "");
}

export function sanitizeField(value, max) {
  return stripTags(value).replace(/\s+/g, " ").trim().slice(0, max);
}

export function isHoneypotFilled(website) {
  return Boolean(String(website ?? "").trim());
}

/**
 * Parse a single forwarded-for hop into a bare IP, or "" if it is not usable.
 * Accepts IPv4, IPv4:port, IPv6, and [IPv6]:port.
 */
export function parseForwardedHop(value) {
  let token = String(value ?? "").trim();
  if (!token || token.toLowerCase() === "unknown") {
    return "";
  }
  if (token.startsWith("[")) {
    const end = token.indexOf("]");
    if (end < 1) {
      return "";
    }
    token = token.slice(1, end);
  } else if (/^\d{1,3}(?:\.\d{1,3}){3}:\d+$/.test(token)) {
    token = token.slice(0, token.lastIndexOf(":"));
  }
  token = token.trim();
  if (!token || /[^0-9a-fA-F.:]/.test(token)) {
    return "";
  }
  const isV4 = /^\d{1,3}(?:\.\d{1,3}){3}$/.test(token);
  const isV6 = token.includes(":") && !token.includes(".");
  return isV4 || isV6 ? token : "";
}

/**
 * Client IP for rate limiting behind a single edge proxy (Coolify Traefik).
 *
 * h3's getRequestIP({ xForwardedFor: true }) uses the leftmost X-Forwarded-For
 * entry, which is client-controlled if the proxy appends instead of replacing.
 * Coolify's default Traefik (no forwardedHeaders.trustedIPs, insecure=false)
 * strips untrusted forwarded headers and then sets X-Real-Ip / appends a single
 * XFF hop from the TCP remote address. Prefer that rightmost XFF hop, then
 * X-Real-Ip, then the socket address.
 */
export function clientIpFromProxyHeaders({
  xRealIp,
  xForwardedFor,
  socketIp,
} = {}) {
  const hops = String(xForwardedFor ?? "")
    .split(",")
    .map((part) => parseForwardedHop(part))
    .filter(Boolean);
  if (hops.length) {
    return hops[hops.length - 1];
  }
  return parseForwardedHop(xRealIp) || parseForwardedHop(socketIp) || "unknown";
}

export function createRateLimiter(
  windowMs = RATE_WINDOW_MS,
  globalMax = 0,
) {
  const hits = new Map();
  const globalHits = [];
  return {
    allow(key) {
      const now = Date.now();
      if (globalMax > 0) {
        while (globalHits.length && now - globalHits[0] >= windowMs) {
          globalHits.shift();
        }
        if (globalHits.length >= globalMax) {
          return false;
        }
      }
      const last = hits.get(key) ?? 0;
      if (now - last < windowMs) {
        return false;
      }
      hits.set(key, now);
      if (globalMax > 0) {
        globalHits.push(now);
      }
      return true;
    },
  };
}
