import type { H3Event } from "h3";

/**
 * Nitro turns `return null` into HTTP 204 with an empty body, and
 * `defineCachedEventHandler` stores a returned `Response` as `{}`.
 * Send the JSON literal `null` so Nuxt 4 can serialize the payload.
 */
export function sendJsonNull(event: H3Event) {
  setResponseStatus(event, 200);
  setResponseHeader(event, "content-type", "application/json");
  return send(event, "null");
}
