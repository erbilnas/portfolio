import { addPending, allowSign, parseSignBody } from "../utils/guestbook";
import { clientIpFromProxyHeaders } from "../utils/guestbook-sanitize.mjs";

function signClientIp(event: Parameters<typeof getHeader>[0]) {
  return clientIpFromProxyHeaders({
    xRealIp: getHeader(event, "x-real-ip"),
    xForwardedFor: getHeader(event, "x-forwarded-for"),
    socketIp: getRequestIP(event),
  });
}

export default defineEventHandler(async (event) => {
  const ip = signClientIp(event);
  if (!allowSign(ip)) {
    setResponseStatus(event, 429);
    return { status: 429, message: "rate_limited" };
  }

  const body = await readBody<{
    name?: unknown;
    note?: unknown;
    website?: unknown;
  }>(event);
  const parsed = parseSignBody(body ?? {});

  if ("honeypot" in parsed) {
    return { status: "pending" };
  }
  if ("invalid" in parsed) {
    setResponseStatus(event, 400);
    return { status: 400, message: "invalid" };
  }

  await addPending(parsed.name, parsed.note);
  return { status: "pending" };
});
