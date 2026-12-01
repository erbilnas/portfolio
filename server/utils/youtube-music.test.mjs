import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import {
  buildYoutubeMusicStatsFromHistory,
  fetchYoutubeMusicFromConfig,
  parseDatasyncId,
  parseYoutubeMusicHistory,
  resetYoutubeMusicAuthState,
  sapisidAuthorization,
  youtubeMusicAuthMode,
} from "./youtube-music.ts";

const ORIGIN = "https://music.youtube.com";

const webHistory = {
  contents: {
    singleColumnBrowseResultsRenderer: {
      tabs: [
        {
          tabRenderer: {
            content: {
              sectionListRenderer: {
                contents: [
                  {
                    musicShelfRenderer: {
                      contents: [
                        trackRow("Wonderwall", "Oasis", "What's the Story"),
                        trackRow("Wonderwall", "Oasis", "What's the Story"),
                        trackRow("Song 2", "Blur", "Blur"),
                      ],
                    },
                  },
                ],
              },
            },
          },
        },
      ],
    },
  },
};

function trackRow(name, artist, album) {
  return {
    musicResponsiveListItemRenderer: {
      flexColumns: [
        {
          musicResponsiveListItemFlexColumnRenderer: {
            text: { runs: [{ text: name }] },
          },
        },
        {
          musicResponsiveListItemFlexColumnRenderer: {
            text: {
              runs: [
                { text: artist },
                { text: " · " },
                { text: album },
                { text: " · " },
                { text: "4:18" },
              ],
            },
          },
        },
      ],
      thumbnail: {
        musicThumbnailRenderer: {
          thumbnail: {
            thumbnails: [{ url: "https://i.ytimg.com/vi/x/hqdefault.jpg" }],
          },
        },
      },
    },
  };
}

const tvHistory = {
  contents: {
    tvBrowseRenderer: {
      content: {
        tileRenderer: {
          contentType: "TILE_CONTENT_TYPE_VIDEO",
          metadata: {
            tileMetadataRenderer: {
              title: { simpleText: "Champagne Supernova" },
              lines: [
                {
                  lineRenderer: {
                    items: [
                      {
                        lineItemRenderer: {
                          text: { simpleText: "Oasis" },
                        },
                      },
                    ],
                  },
                },
              ],
            },
          },
          header: {
            tileHeaderRenderer: {
              thumbnail: {
                thumbnails: [{ url: "https://i.ytimg.com/vi/tv/hqdefault.jpg" }],
              },
            },
          },
        },
      },
    },
  },
};

function jsonResponse(status, body) {
  return {
    ok: status >= 200 && status < 300,
    status,
    json: async () => body,
    text: async () => (typeof body === "string" ? body : JSON.stringify(body)),
  };
}

function tokenResponse(accessToken, expiresIn = 3600) {
  return jsonResponse(200, {
    access_token: accessToken,
    expires_in: expiresIn,
    token_type: "Bearer",
  });
}

function oauthConfig(extra = {}) {
  return {
    clientId: "client-id.apps.googleusercontent.com",
    clientSecret: "client-secret-value",
    refreshToken: "super-secret-refresh",
    authUser: "0",
    ...extra,
  };
}

const cookie =
  "SAPISID=abc; __Secure-3PAPISID=abc; __Secure-1PAPISID=one";

function callsOf(records, predicate) {
  return records.filter(predicate);
}

async function run(name, fn) {
  resetYoutubeMusicAuthState();
  try {
    await fn();
    console.log(`ok ${name}`);
  } catch (err) {
    console.error(`FAIL ${name}`);
    throw err;
  } finally {
    resetYoutubeMusicAuthState();
  }
}

await run("parses web history and ranks stats", async () => {
  const track = parseYoutubeMusicHistory(webHistory);
  assert.equal(track?.name, "Wonderwall");
  assert.equal(track?.artist, "Oasis");
  assert.equal(track?.album.name, "What's the Story");
  assert.match(track?.album.image ?? "", /ytimg/);

  const stats = buildYoutubeMusicStatsFromHistory([
    { name: "A", artist: "Oasis", album: { name: "X", image: "" }, is_playing: false },
    { name: "B", artist: "Oasis", album: { name: "", image: "" }, is_playing: false },
    { name: "A", artist: "Oasis", album: { name: "X", image: "" }, is_playing: false },
    { name: "C", artist: "Blur", album: { name: "", image: "" }, is_playing: false },
  ]);
  assert.equal(stats?.topArtistsByMonth[0]?.label, "Oasis");
  assert.equal(stats?.topArtistsByMonth[0]?.popularity, 3);
  assert.equal(stats?.topArtistsByMonth[0]?.count, 100);
  assert.equal(stats?.topTracksByMonth[0]?.label, "A");
  assert.equal(stats?.topTracksByMonth[0]?.popularity, 2);
  assert.equal(stats?.timeRange, "history");
});

await run("parses datasync ids and SAPISID hashes", async () => {
  const primary = parseDatasyncId("user-session-id||");
  assert.equal(primary.userSessionId, "user-session-id");
  assert.equal(primary.delegatedSessionId, null);

  const brand = parseDatasyncId("delegated-id||user-session-id");
  assert.equal(brand.userSessionId, "user-session-id");
  assert.equal(brand.delegatedSessionId, "delegated-id");
  assert.notEqual(brand.userSessionId, "delegated-id||user-session-id".split("||")[0]);

  assert.equal(parseDatasyncId("just-user").userSessionId, "just-user");
  assert.equal(sapisidAuthorization("SID=nope", ORIGIN, null), null);

  const modern = sapisidAuthorization(cookie, ORIGIN, "user-session-id");
  assert.ok(modern);
  const match = modern.match(/SAPISIDHASH (\d+)_([a-f0-9]+)_u/);
  assert.ok(match);
  const timestamp = match[1];
  const digest = createHash("sha1")
    .update(`user-session-id ${timestamp} abc ${ORIGIN}`)
    .digest("hex");
  assert.equal(match[2], digest);
  assert.match(modern, /SAPISID1PHASH \d+_[a-f0-9]+_u/);
  assert.match(modern, /SAPISID3PHASH \d+_[a-f0-9]+_u/);

  const classic = sapisidAuthorization(cookie, ORIGIN, null);
  assert.ok(classic);
  assert.doesNotMatch(classic, /_u/);
});

await run("reports auth mode without reading secret values", async () => {
  assert.equal(youtubeMusicAuthMode(oauthConfig()), "oauth");
  assert.equal(
    youtubeMusicAuthMode({ cookie, clientId: "only-one" }),
    "cookie",
  );
  assert.equal(youtubeMusicAuthMode({}), "unconfigured");
  assert.equal(youtubeMusicAuthMode(null), "unconfigured");
});

await run("exchanges and caches the access token until expiry", async () => {
  let tokenHits = 0;
  let now = 1_700_000_000_000;
  const fetch = async (url) => {
    if (String(url).includes("oauth2.googleapis.com/token")) {
      tokenHits += 1;
      return tokenResponse("tok-cached");
    }
    return jsonResponse(200, webHistory);
  };

  const first = await fetchYoutubeMusicFromConfig(oauthConfig(), {
    fetch,
    now: () => now,
  });
  const second = await fetchYoutubeMusicFromConfig(oauthConfig(), {
    fetch,
    now: () => now + 10_000,
  });
  assert.equal(first?.name, "Wonderwall");
  assert.equal(second?.artist, "Oasis");
  assert.equal(second?.stats?.topArtistsByMonth[0]?.label, "Oasis");
  assert.equal(tokenHits, 1);

  now += 3_600_000;
  await fetchYoutubeMusicFromConfig(oauthConfig(), {
    fetch,
    now: () => now,
  });
  assert.equal(tokenHits, 2);
});

await run("dedupes concurrent token refresh", async () => {
  let tokenHits = 0;
  let release;
  const gate = new Promise((resolve) => {
    release = resolve;
  });
  const fetch = async (url) => {
    if (String(url).includes("oauth2.googleapis.com/token")) {
      tokenHits += 1;
      await gate;
      return tokenResponse("tok-shared");
    }
    return jsonResponse(200, webHistory);
  };

  const pending = Promise.all([
    fetchYoutubeMusicFromConfig(oauthConfig(), { fetch, now: () => 10 }),
    fetchYoutubeMusicFromConfig(oauthConfig(), { fetch, now: () => 10 }),
  ]);
  await new Promise((resolve) => setTimeout(resolve, 30));
  assert.equal(tokenHits, 1);
  release();
  const [a, b] = await pending;
  assert.equal(a?.name, "Wonderwall");
  assert.equal(b?.name, "Wonderwall");
  assert.equal(tokenHits, 1);
});

await run("refreshes once after a 401 and retries with the new token", async () => {
  let tokenHits = 0;
  const authorizations = [];
  const fetch = async (url, init) => {
    if (String(url).includes("oauth2.googleapis.com/token")) {
      tokenHits += 1;
      const body = String(init?.body ?? "");
      assert.match(body, /grant_type=refresh_token/);
      assert.match(body, /refresh_token=super-secret-refresh/);
      assert.doesNotMatch(String(url), /super-secret-refresh/);
      return tokenResponse(tokenHits === 1 ? "stale" : "fresh");
    }
    authorizations.push(init?.headers?.Authorization);
    if (init?.headers?.Authorization === "Bearer stale") {
      return jsonResponse(401, { error: { code: 401, status: "UNAUTHENTICATED" } });
    }
    assert.equal(init?.headers?.Authorization, "Bearer fresh");
    assert.match(init?.headers?.["X-Goog-Request-Time"] ?? "", /^\d+$/);
    assert.equal(init?.headers?.["X-Goog-AuthUser"], "0");
    assert.doesNotMatch(String(url), /[?&]key=/);
    const body = JSON.parse(String(init?.body));
    assert.equal(body.browseId, "FEmusic_history");
    assert.equal(body.context.client.clientName, "WEB_REMIX");
    return jsonResponse(200, webHistory);
  };

  const result = await fetchYoutubeMusicFromConfig(oauthConfig(), {
    fetch,
    now: () => 1_700_000_000_000,
  });
  assert.equal(result?.name, "Wonderwall");
  assert.equal(tokenHits, 2);
  assert.deepEqual(authorizations, ["Bearer stale", "Bearer fresh"]);
});

await run("prefers OAuth over a configured cookie", async () => {
  const seen = [];
  const fetch = async (url, init) => {
    seen.push({ url: String(url), init });
    if (String(url).includes("oauth2.googleapis.com/token")) {
      return tokenResponse("oauth-tok");
    }
    return jsonResponse(200, webHistory);
  };

  const result = await fetchYoutubeMusicFromConfig(
    oauthConfig({
      cookie,
      authUser: "2",
      datasyncId: "delegated-id||user-session-id",
    }),
    { fetch, now: () => Date.UTC(2026, 11, 1) },
  );
  assert.equal(result?.name, "Wonderwall");
  assert.equal(
    seen.filter((call) => call.url.includes("oauth2.googleapis.com/token")).length,
    1,
  );
  const browse = seen.find((call) => call.url.includes("/youtubei/v1/browse"));
  assert.ok(browse);
  assert.equal(browse.init.headers.Authorization, "Bearer oauth-tok");
  assert.equal(browse.init.headers["X-Goog-AuthUser"], "2");
  assert.doesNotMatch(browse.init.headers.Cookie ?? "", /SAPISID/);
  assert.doesNotMatch(browse.url, /[?&]key=/);
  const body = JSON.parse(browse.init.body);
  assert.equal(body.context.user.onBehalfOfUser, "delegated-id");
  assert.equal(body.context.client.clientVersion, "1.20261201.01.00");
  assert.equal(
    seen.some((call) => String(call.init?.headers?.Authorization ?? "").includes("SAPISIDHASH")),
    false,
  );
});

await run("falls back to TVHTML5 when WEB_REMIX does not return tracks", async () => {
  const clients = [];
  const fetch = async (url, init) => {
    if (String(url).includes("oauth2.googleapis.com/token")) {
      return tokenResponse("tv-tok");
    }
    const body = JSON.parse(String(init?.body));
    clients.push(body.context.client.clientName);
    if (body.context.client.clientName === "WEB_REMIX") {
      return jsonResponse(400, { error: { message: "Request contains an invalid argument." } });
    }
    assert.equal(body.context.client.clientName, "TVHTML5");
    assert.equal(body.context.client.clientVersion, "7.20250923.13.00");
    assert.equal(init?.headers?.["User-Agent"], "Mozilla/5.0 (ChromiumStylePlatform) Cobalt/Version");
    assert.equal(init?.headers?.Authorization, "Bearer tv-tok");
    return jsonResponse(200, tvHistory);
  };

  const result = await fetchYoutubeMusicFromConfig(oauthConfig(), {
    fetch,
    now: () => 1_700_000_000_000,
  });
  assert.deepEqual(clients, ["WEB_REMIX", "TVHTML5"]);
  assert.equal(result?.name, "Champagne Supernova");
  assert.equal(result?.artist, "Oasis");
  assert.match(result?.album.image ?? "", /ytimg/);
});

await run("uses the cookie when OAuth env vars are absent", async () => {
  let tokenHits = 0;
  const fetch = async (url, init) => {
    if (String(url).includes("oauth2.googleapis.com/token")) tokenHits += 1;
    assert.match(String(url), /[?&]key=/);
    assert.match(init?.headers?.Authorization ?? "", /^SAPISIDHASH \d+_[a-f0-9]+_u/);
    assert.match(init?.headers?.Cookie ?? "", /SAPISID=abc/);
    assert.equal(init?.headers?.["X-Goog-AuthUser"], "1");
    const body = JSON.parse(String(init?.body));
    assert.equal(body.context.user.onBehalfOfUser, "delegated-id");
    assert.equal(body.context.client.clientName, "WEB_REMIX");
    return jsonResponse(200, webHistory);
  };

  const result = await fetchYoutubeMusicFromConfig(
    {
      cookie,
      authUser: "1",
      datasyncId: "delegated-id||user-session-id",
    },
    { fetch },
  );
  assert.equal(result?.name, "Wonderwall");
  assert.equal(tokenHits, 0);
});

await run("falls back to the cookie when OAuth env is incomplete", async () => {
  let tokenHits = 0;
  const warnings = [];
  const original = console.warn;
  console.warn = (...args) => warnings.push(args.join(" "));
  try {
    const fetch = async (url, init) => {
      if (String(url).includes("oauth2.googleapis.com/token")) tokenHits += 1;
      assert.match(init?.headers?.Authorization ?? "", /SAPISIDHASH/);
      return jsonResponse(200, webHistory);
    };
    const result = await fetchYoutubeMusicFromConfig(
      { clientId: "only-id", cookie, datasyncId: "user-session-id||" },
      { fetch },
    );
    assert.equal(result?.name, "Wonderwall");
    assert.equal(tokenHits, 0);
    assert.ok(warnings.some((line) => line.includes("OAuth env is incomplete")));
    assert.ok(warnings.every((line) => !line.includes("only-id")));
  } finally {
    console.warn = original;
  }
});

await run("does not log tokens when refresh fails", async () => {
  const warnings = [];
  const original = console.warn;
  console.warn = (...args) => warnings.push(args.join(" "));
  try {
    const fetch = async (url) => {
      assert.match(String(url), /oauth2\.googleapis\.com\/token/);
      return jsonResponse(400, { error: "invalid_grant" });
    };
    const result = await fetchYoutubeMusicFromConfig(
      oauthConfig({ cookie }),
      { fetch, now: () => 1_700_000_000_000 },
    );
    assert.equal(result, null);
    assert.ok(warnings.some((line) => line.includes("invalid_grant")));
    assert.ok(warnings.every((line) => !line.includes("super-secret-refresh")));
    assert.ok(warnings.every((line) => !line.includes("client-secret-value")));
    assert.equal(
      callsOf(warnings, (line) => line.includes("SAPISIDHASH")).length,
      0,
    );
  } finally {
    console.warn = original;
  }
});

await run("returns null when nothing is configured", async () => {
  let called = false;
  const result = await fetchYoutubeMusicFromConfig(
    {},
    {
      fetch: async () => {
        called = true;
        return jsonResponse(500, {});
      },
    },
  );
  assert.equal(result, null);
  assert.equal(called, false);
});

console.log("youtube-music: ok");
