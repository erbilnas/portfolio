#!/usr/bin/env node
/**
 * One-time Google OAuth device flow for YouTube Music.
 *
 *   YOUTUBE_MUSIC_CLIENT_ID=... YOUTUBE_MUSIC_CLIENT_SECRET=... \
 *     bun scripts/youtube-music-oauth.mjs
 *
 * The OAuth client in Google Cloud must be "TVs and Limited Input devices"
 * with YouTube Data API v3 enabled. Prints the refresh token for Coolify.
 * Does not print the access token.
 */

const DEVICE_CODE_URL = "https://oauth2.googleapis.com/device/code";
const TOKEN_URL = "https://oauth2.googleapis.com/token";
const SCOPE = "https://www.googleapis.com/auth/youtube";
const USER_AGENT =
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64; rv:88.0) Gecko/20100101 Firefox/88.0 Cobalt/Version";

function arg(name) {
  const index = process.argv.indexOf(name);
  if (index === -1) return "";
  return process.argv[index + 1] ?? "";
}

function fail(message) {
  console.error(message);
  process.exit(1);
}

async function postForm(url, fields) {
  const response = await fetch(url, {
    method: "POST",
    headers: {
      Accept: "application/json",
      "Content-Type": "application/x-www-form-urlencoded",
      "User-Agent": USER_AGENT,
    },
    body: new URLSearchParams(fields),
  });
  let payload = {};
  try {
    const parsed = await response.json();
    if (parsed && typeof parsed === "object") payload = parsed;
  } catch {
    payload = {};
  }
  return { ok: response.ok, status: response.status, payload };
}

function errorCode(payload) {
  return typeof payload.error === "string" ? payload.error : "";
}

const clientId = arg("--client-id") || process.env.YOUTUBE_MUSIC_CLIENT_ID || "";
const clientSecret =
  arg("--client-secret") || process.env.YOUTUBE_MUSIC_CLIENT_SECRET || "";

if (!clientId || !clientSecret) {
  fail(
    "Set YOUTUBE_MUSIC_CLIENT_ID and YOUTUBE_MUSIC_CLIENT_SECRET, or pass --client-id and --client-secret.",
  );
}

const code = await postForm(DEVICE_CODE_URL, {
  client_id: clientId,
  scope: SCOPE,
});

if (!code.ok || !code.payload.device_code || !code.payload.user_code) {
  fail(
    `Device code request failed (${code.status}${errorCode(code.payload) ? `: ${errorCode(code.payload)}` : ""}).`,
  );
}

const verificationUrl =
  code.payload.verification_url ||
  code.payload.verification_uri ||
  "https://www.google.com/device";

console.log("Open this URL and approve YouTube access:");
console.log(verificationUrl);
console.log("");
console.log(`Enter this code: ${code.payload.user_code}`);
console.log("");

let intervalMs = Math.max(5, Number(code.payload.interval) || 5) * 1000;
const deadline =
  Date.now() + (Number(code.payload.expires_in) || 1800) * 1000;

while (Date.now() < deadline) {
  await new Promise((resolve) => setTimeout(resolve, intervalMs));
  const token = await postForm(TOKEN_URL, {
    client_id: clientId,
    client_secret: clientSecret,
    device_code: String(code.payload.device_code),
    grant_type: "urn:ietf:params:oauth:grant-type:device_code",
  });
  const error = errorCode(token.payload);

  if (token.payload.refresh_token) {
    console.log("Paste these into Coolify, then restart:");
    console.log("");
    console.log(`YOUTUBE_MUSIC_CLIENT_ID=${clientId}`);
    console.log(`YOUTUBE_MUSIC_CLIENT_SECRET=${clientSecret}`);
    console.log(`YOUTUBE_MUSIC_REFRESH_TOKEN=${token.payload.refresh_token}`);
    console.log("");
    console.log(
      "Leave the OAuth consent screen in Production if you can. Testing expires the refresh token after 7 days.",
    );
    process.exit(0);
  }

  if (error === "authorization_pending") continue;
  if (error === "slow_down") {
    intervalMs += 5000;
    continue;
  }
  if (error === "access_denied") fail("Access was denied.");
  if (error === "expired_token") fail("The device code expired. Run the command again.");
  fail(
    `Token poll failed (${token.status}${error ? `: ${error}` : ""}).`,
  );
}

fail("The device code expired. Run the command again.");
