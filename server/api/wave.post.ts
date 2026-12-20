import { clientIpFromProxyHeaders } from "../utils/guestbook-sanitize.mjs";
import { nitroWaveStorage, recordWave } from "../utils/wave";

function waveClientIp(event: Parameters<typeof getHeader>[0]) {
  return clientIpFromProxyHeaders({
    xRealIp: getHeader(event, "x-real-ip"),
    xForwardedFor: getHeader(event, "x-forwarded-for"),
    socketIp: getRequestIP(event),
  });
}

export default defineEventHandler(async (event) => {
  const result = await recordWave({
    storage: nitroWaveStorage(),
    ip: waveClientIp(event),
  });

  if (!result.accepted) {
    setResponseStatus(event, 429);
    return { status: 429, message: "rate_limited", count: result.count };
  }

  return { count: result.count };
});
