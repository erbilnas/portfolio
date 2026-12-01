import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import {
  YOUTUBE_MUSIC_HISTORY_MAX_PLAYS,
  YOUTUBE_MUSIC_HISTORY_WINDOW_MS,
  buildYoutubeMusicStatsFromPlays,
  emptyYoutubeMusicHistoryState,
  ingestYoutubeMusicSnapshot,
  recordYoutubeMusicSnapshot,
} from "./youtube-music-history.ts";
import {
  buildYoutubeMusicOnRepeat,
  buildYoutubeMusicStatsFromHistory,
  fetchYoutubeMusicFromConfig,
  parseDatasyncId,
  parseLikedSongsCount,
  parseSongCount,
  parseYoutubeMusicHistory,
  parseYoutubeMusicHistoryTracks,
  recentYoutubeMusicTracks,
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

const OAUTH_UA =
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64; rv:88.0) Gecko/20100101 Firefox/88.0 Cobalt/Version";
const FALL_ART = "https://yt3.googleusercontent.com/fall=w544-h544-l90-rj";

function textNode(value) {
  return typeof value === "string" ? { simpleText: value } : value;
}

function lastPlayedTile({ title, artist, videoId, thumbs, line2 }) {
  const lines = [
    {
      lineRenderer: {
        items: [{ lineItemRenderer: { text: textNode(artist) } }],
      },
    },
  ];
  if (line2) {
    lines.push({
      lineRenderer: {
        items: [{ lineItemRenderer: { text: { simpleText: line2 } } }],
      },
    });
  }
  const tile = {
    metadata: {
      tileMetadataRenderer: {
        title: textNode(title),
        lines,
      },
    },
    header: {
      tileHeaderRenderer: {
        thumbnail: { thumbnails: thumbs },
      },
    },
  };
  if (videoId) tile.onSelectCommand = { watchEndpoint: { videoId } };
  return { tileRenderer: tile };
}

/** Realistic FEmusic_last_played: playlist tile, song tiles, one duplicate video. */
const lastPlayed = {
  contents: {
    sectionListRenderer: {
      contents: [
        {
          gridRenderer: {
            items: [
              lastPlayedTile({
                title: "Liked Music",
                artist: "Playlist",
                thumbs: [
                  {
                    url: "https://yt3.googleusercontent.com/liked=w226",
                    width: 226,
                    height: 226,
                  },
                ],
              }),
              lastPlayedTile({
                title: "The Fall of Feathers",
                artist: "Martin Rubashov",
                videoId: "99TlTdIPjC0",
                line2: "Song • 34 views",
                thumbs: [
                  { url: FALL_ART, width: 544, height: 544 },
                  {
                    url: "https://yt3.googleusercontent.com/fall=w60-h60-l90-rj",
                    width: 60,
                    height: 60,
                  },
                ],
              }),
              lastPlayedTile({
                title: "Not This",
                artist: "Someone Else",
                videoId: "99TlTdIPjC0",
                thumbs: [
                  {
                    url: "https://yt3.googleusercontent.com/fall=w60-h60-l90-rj",
                    width: 60,
                    height: 60,
                  },
                ],
              }),
              lastPlayedTile({
                title: { runs: [{ text: "Numb" }] },
                artist: { runs: [{ text: "Linkin" }, { text: " Park" }] },
                videoId: "kXYiU_JCYtU",
                line2: "116M views • 5y ago",
                thumbs: [
                  {
                    url: "https://i.ytimg.com/vi/kXYiU_JCYtU/hqdefault.jpg",
                    width: 480,
                    height: 360,
                  },
                ],
              }),
            ],
          },
        },
      ],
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
    assert.equal(body.browseId, "FEmusic_last_played");
    assert.equal(body.context.client.clientName, "TVHTML5");
    assert.equal(body.context.client.clientVersion, "7.20250923.13.00");
    assert.equal(init?.headers?.["User-Agent"], OAUTH_UA);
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
  assert.equal(body.browseId, "FEmusic_last_played");
  assert.equal(body.context.client.clientName, "TVHTML5");
  assert.equal(body.context.client.clientVersion, "7.20250923.13.00");
  assert.equal(body.context.user.onBehalfOfUser, "delegated-id");
  assert.equal(browse.init.headers["User-Agent"], OAUTH_UA);
  assert.equal(
    seen.some((call) => String(call.init?.headers?.Authorization ?? "").includes("SAPISIDHASH")),
    false,
  );
});

await run("parses FEmusic_last_played tiles and skips playlists", async () => {
  const tracks = parseYoutubeMusicHistoryTracks(lastPlayed);
  assert.equal(tracks.length, 2);
  assert.equal(tracks[0].name, "The Fall of Feathers");
  assert.equal(tracks[0].title, "The Fall of Feathers");
  assert.equal(tracks[0].artist, "Martin Rubashov");
  assert.equal(tracks[0].id, "99TlTdIPjC0");
  assert.equal(tracks[0].videoId, "99TlTdIPjC0");
  assert.equal(tracks[0].url, "https://music.youtube.com/watch?v=99TlTdIPjC0");
  assert.equal(tracks[0].albumArt, FALL_ART);
  assert.equal(tracks[0].album.image, FALL_ART);
  assert.equal(tracks[0].album.name, "");
  assert.equal(tracks[1].name, "Numb");
  assert.equal(tracks[1].title, "Numb");
  assert.equal(tracks[1].artist, "Linkin Park");
  assert.equal(tracks[1].videoId, "kXYiU_JCYtU");
  assert.equal(
    tracks.some((track) => track.name === "Liked Music" || track.name === "Not This"),
    false,
  );
  assert.equal(parseYoutubeMusicHistory(lastPlayed)?.videoId, "99TlTdIPjC0");
});

await run("oauth browse uses TVHTML5 FEmusic_last_played", async () => {
  const browses = [];
  const fetch = async (url, init) => {
    if (String(url).includes("oauth2.googleapis.com/token")) {
      return tokenResponse("tv-tok");
    }
    browses.push({ url: String(url), init });
    return jsonResponse(200, lastPlayed);
  };

  const result = await fetchYoutubeMusicFromConfig(oauthConfig(), {
    fetch,
    now: () => 1_700_000_000_000,
  });

  assert.equal(browses.length, 1);
  assert.equal(
    browses[0].url,
    "https://music.youtube.com/youtubei/v1/browse?prettyPrint=false",
  );
  assert.equal(browses[0].init.headers.Authorization, "Bearer tv-tok");
  assert.equal(browses[0].init.headers.Origin, ORIGIN);
  assert.equal(browses[0].init.headers["Content-Type"], "application/json");
  assert.equal(browses[0].init.headers["User-Agent"], OAUTH_UA);
  assert.doesNotMatch(browses[0].url, /[?&]key=/);
  const body = JSON.parse(browses[0].init.body);
  assert.equal(body.browseId, "FEmusic_last_played");
  assert.deepEqual(body.context.client, {
    clientName: "TVHTML5",
    clientVersion: "7.20250923.13.00",
    hl: "en",
  });
  assert.equal(body.context.user, undefined);
  assert.equal(result?.name, "The Fall of Feathers");
  assert.equal(result?.artist, "Martin Rubashov");
  assert.equal(result?.videoId, "99TlTdIPjC0");
  assert.equal(result?.albumArt, FALL_ART);
  const fall = result?.stats?.topTracksByMonth.find(
    (item) => item.label === "The Fall of Feathers",
  );
  assert.equal(fall?.popularity, 1);
  assert.equal(result?.stats?.topTracksByMonth.length, 2);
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
    assert.equal(body.browseId, "FEmusic_history");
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

function snap(name, artist, album = "") {
  return { name, artist, album: { name: album } };
}

function playsNamed(state, name) {
  return state.plays.filter((play) => play.name === name).length;
}

await run("seeds one play per track on the first snapshot", async () => {
  const input = emptyYoutubeMusicHistoryState();
  const seeded = recordYoutubeMusicSnapshot(
    input,
    [
      snap("Wonderwall", "Oasis", "What's the Story"),
      snap("Song 2", "Blur", "Blur"),
    ],
    1_700_000_000_000,
  );

  assert.equal(input.plays.length, 0);
  assert.deepEqual(input.lastSnapshotKeys, []);
  assert.deepEqual(
    seeded.plays.map((play) => play.name),
    ["Wonderwall", "Song 2"],
  );
  assert.deepEqual(seeded.lastSnapshotKeys, [
    "wonderwall::oasis",
    "song 2::blur",
  ]);
  assert.equal(seeded.plays[0].albumName, "What's the Story");
  assert.equal(seeded.plays[0].playedAt, 1_700_000_000_000);

  const byId = recordYoutubeMusicSnapshot(
    emptyYoutubeMusicHistoryState(),
    [
      { id: "99TlTdIPjC0", name: "The Fall of Feathers", artist: "Martin Rubashov" },
      { id: "   ", name: "  Hey   Jude ", artist: "The Beatles" },
    ],
    50,
  );
  assert.deepEqual(byId.lastSnapshotKeys, [
    "99TlTdIPjC0",
    "hey jude::the beatles",
  ]);
});

await run("does not inflate counts when the same snapshot is repeated", async () => {
  const tracks = [snap("Wonderwall", "Oasis"), snap("Song 2", "Blur")];
  const first = recordYoutubeMusicSnapshot(
    emptyYoutubeMusicHistoryState(),
    tracks,
    1_000,
  );
  const second = recordYoutubeMusicSnapshot(first, tracks, 5_000);
  assert.equal(second.plays.length, 2);
  assert.deepEqual(second.lastSnapshotKeys, first.lastSnapshotKeys);

  const cleared = recordYoutubeMusicSnapshot(second, [], 9_000);
  assert.deepEqual(cleared.lastSnapshotKeys, second.lastSnapshotKeys);
  assert.equal(cleared.plays.length, 2);
});

await run("records tracks prepended before the previous top", async () => {
  const first = recordYoutubeMusicSnapshot(
    emptyYoutubeMusicHistoryState(),
    [snap("A", "Oasis"), snap("B", "Blur"), snap("C", "Coldplay")],
    1_000,
  );
  const next = recordYoutubeMusicSnapshot(
    first,
    [
      snap("D", "Radiohead"),
      snap("E", "Radiohead"),
      snap("A", "Oasis"),
      snap("B", "Blur"),
    ],
    2_000,
  );
  assert.equal(playsNamed(next, "D"), 1);
  assert.equal(playsNamed(next, "E"), 1);
  assert.equal(playsNamed(next, "A"), 1);
  assert.equal(playsNamed(next, "C"), 1);
  assert.deepEqual(next.lastSnapshotKeys[0], "d::radiohead");
});

await run("increments a replay and ignores the following reload", async () => {
  const first = recordYoutubeMusicSnapshot(
    emptyYoutubeMusicHistoryState(),
    [snap("A", "Oasis"), snap("B", "Blur"), snap("C", "Coldplay")],
    1_000,
  );
  const replay = recordYoutubeMusicSnapshot(
    first,
    [snap("B", "Blur", "Blur"), snap("A", "Oasis"), snap("C", "Coldplay")],
    2_000,
  );
  assert.equal(playsNamed(replay, "B"), 2);
  assert.equal(playsNamed(replay, "A"), 1);

  const reload = recordYoutubeMusicSnapshot(
    replay,
    [snap("B", "Blur", "Blur"), snap("A", "Oasis"), snap("C", "Coldplay")],
    3_000,
  );
  assert.equal(playsNamed(reload, "B"), 2);

  const stats = buildYoutubeMusicStatsFromPlays(reload.plays, 3_000);
  assert.equal(stats?.timeRange, "history");
  assert.equal(stats?.topTracksByMonth[0]?.label, "B");
  assert.equal(stats?.topTracksByMonth[0]?.popularity, 2);
  assert.equal(stats?.topTracksByMonth[0]?.count, 100);
  assert.equal(stats?.topTracksByMonth[0]?.subtitle, "Blur · Blur");
  assert.equal(stats?.topTracksByMonth[1]?.popularity, 1);
  assert.equal(stats?.topTracksByMonth[1]?.count, 50);
  assert.equal(stats?.topArtistsByMonth[0]?.label, "Blur");
  assert.equal(stats?.topArtistsByMonth[0]?.popularity, 2);
});

await run("records unseen tracks when the previous top scrolls off", async () => {
  const first = recordYoutubeMusicSnapshot(
    emptyYoutubeMusicHistoryState(),
    [snap("A", "Oasis"), snap("B", "Blur")],
    1_000,
  );
  const swapped = recordYoutubeMusicSnapshot(
    first,
    [snap("X", "MGMT"), snap("Y", "MGMT")],
    2_000,
  );
  assert.equal(playsNamed(swapped, "X"), 1);
  assert.equal(playsNamed(swapped, "Y"), 1);
  assert.equal(playsNamed(swapped, "A"), 1);
});

await run("counts a replay when the previous top has scrolled off", async () => {
  const first = recordYoutubeMusicSnapshot(
    emptyYoutubeMusicHistoryState(),
    [snap("A", "Oasis"), snap("B", "Blur"), snap("C", "Coldplay")],
    1_000,
  );
  const rotated = recordYoutubeMusicSnapshot(
    first,
    [snap("C", "Coldplay"), snap("B", "Blur")],
    2_000,
  );
  assert.equal(playsNamed(rotated, "C"), 2);
  assert.equal(playsNamed(rotated, "B"), 1);
  assert.equal(playsNamed(rotated, "A"), 1);
});

await run("drops plays older than 30 days", async () => {
  const now = 1_800_000_000_000;
  const state = recordYoutubeMusicSnapshot(
    {
      lastSnapshotKeys: ["keep::ann"],
      plays: [
        {
          key: "old::ann",
          name: "Old",
          artist: "Ann",
          albumName: "",
          playedAt: now - YOUTUBE_MUSIC_HISTORY_WINDOW_MS - 1,
        },
        {
          key: "keep::ann",
          name: "Keep",
          artist: "Ann",
          albumName: "LP",
          playedAt: now - YOUTUBE_MUSIC_HISTORY_WINDOW_MS,
        },
      ],
    },
    [snap("Keep", "Ann", "LP")],
    now,
  );
  assert.deepEqual(
    state.plays.map((play) => play.name),
    ["Keep"],
  );
});

await run("ranks charts by play count, then recency, then name", async () => {
  const now = 5_000_000;
  const stats = buildYoutubeMusicStatsFromPlays(
    [
      { key: "zebra::mio", name: "Zebra", artist: "Mio", albumName: "", playedAt: 100 },
      { key: "zebra::mio", name: "Zebra", artist: "Mio", albumName: "", playedAt: 100 },
      { key: "alpha::mio", name: "Alpha", artist: "Mio", albumName: "Room", playedAt: 100 },
      { key: "alpha::mio", name: "Alpha", artist: "Mio", albumName: "Room", playedAt: 100 },
      { key: "middle::bea", name: "Middle", artist: "Bea", albumName: "", playedAt: 400 },
      { key: "middle::bea", name: "Middle", artist: "Bea", albumName: "", playedAt: 900 },
      { key: "middle::bea", name: "Middle", artist: "Bea", albumName: "", playedAt: 900 },
      {
        key: "expired::mio",
        name: "Expired",
        artist: "Mio",
        albumName: "",
        playedAt: now - YOUTUBE_MUSIC_HISTORY_WINDOW_MS - 5,
      },
    ],
    now,
  );

  assert.deepEqual(
    stats?.topTracksByMonth.map((item) => [item.label, item.popularity, item.count]),
    [
      ["Middle", 3, 100],
      ["Alpha", 2, 67],
      ["Zebra", 2, 67],
    ],
  );
  assert.equal(stats?.topTracksByMonth[1]?.subtitle, "Mio · Room");
  assert.deepEqual(
    stats?.topArtistsByMonth.map((item) => [item.label, item.popularity, item.count]),
    [
      ["Mio", 4, 100],
      ["Bea", 3, 75],
    ],
  );
  assert.equal(stats?.topTracksCount, 3);
  assert.equal(stats?.topArtistsCount, 2);
});

await run("keeps the newest 5000 plays", async () => {
  const plays = Array.from({ length: YOUTUBE_MUSIC_HISTORY_MAX_PLAYS }, (_, i) => ({
    key: `k${i}`,
    name: `N${i}`,
    artist: "A",
    albumName: "",
    playedAt: 1_000 + i,
  }));
  const next = recordYoutubeMusicSnapshot(
    { lastSnapshotKeys: ["k4999"], plays },
    [
      { id: "new", name: "New", artist: "A" },
      { id: "k4999", name: "N4999", artist: "A" },
    ],
    1_000 + YOUTUBE_MUSIC_HISTORY_MAX_PLAYS,
  );
  assert.equal(next.plays.length, YOUTUBE_MUSIC_HISTORY_MAX_PLAYS);
  assert.equal(next.plays.at(-1)?.key, "new");
  assert.equal(next.plays.some((play) => play.key === "k0"), false);
  assert.equal(next.plays.some((play) => play.key === "k1"), true);
});

await run("accumulates in memory when site storage is unavailable", async () => {
  const first = await ingestYoutubeMusicSnapshot(
    [snap("A", "Oasis"), snap("B", "Blur")],
    1_000,
  );
  assert.equal(first.plays.length, 2);
  const same = await ingestYoutubeMusicSnapshot(
    [snap("A", "Oasis"), snap("B", "Blur")],
    2_000,
  );
  assert.equal(same.plays.length, 2);
  const replay = await ingestYoutubeMusicSnapshot(
    [snap("B", "Blur"), snap("A", "Oasis")],
    3_000,
  );
  assert.equal(playsNamed(replay, "B"), 2);
  assert.equal(playsNamed(replay, "A"), 1);
});

function likedMusicBrowse(songLine) {
  const body = structuredClone(lastPlayed);
  const tile =
    body.contents.sectionListRenderer.contents[0].gridRenderer.items[0]
      .tileRenderer;
  tile.metadata.tileMetadataRenderer.lines = [
    {
      lineRenderer: {
        items: [
          { lineItemRenderer: { text: { simpleText: "Auto playlist" } } },
          { lineItemRenderer: { text: { simpleText: " • " } } },
          { lineItemRenderer: { text: { simpleText: "Ada Lovelace" } } },
          { lineItemRenderer: { text: { simpleText: " • " } } },
          { lineItemRenderer: { text: { simpleText: songLine } } },
        ],
      },
    },
  ];
  return body;
}

await run("parses liked song counts without a hardcoded account name", async () => {
  assert.equal(
    parseSongCount("Auto playlist • Erbil Nas • 4,278 songs"),
    4278,
  );
  assert.equal(parseSongCount("1 song"), 1);
  assert.equal(parseSongCount("12,345,678 songs"), 12345678);
  assert.equal(parseSongCount("4 278 songs"), 4278);
  assert.equal(parseSongCount("2 songs, then 4,278 songs"), 4278);
  assert.equal(parseSongCount("34 views"), undefined);
  assert.equal(parseSongCount("4,278"), undefined);

  const withCount = likedMusicBrowse("4,278 songs");
  assert.equal(parseLikedSongsCount(withCount), 4278);
  assert.equal(parseLikedSongsCount(likedMusicBrowse("1 song")), 1);

  const missingTile = structuredClone(lastPlayed);
  missingTile.contents.sectionListRenderer.contents[0].gridRenderer.items.shift();
  assert.equal(parseLikedSongsCount(missingTile), undefined);
  assert.equal(parseLikedSongsCount(lastPlayed), undefined);
  assert.equal(parseLikedSongsCount({}), undefined);
});

await run("recent tracks skip the featured row and playlist tiles", async () => {
  const parsed = parseYoutubeMusicHistoryTracks(lastPlayed);
  const recent = recentYoutubeMusicTracks(parsed);
  assert.equal(recent.length, 1);
  assert.equal(recent[0].name, "Numb");
  assert.equal(recent[0].artist, "Linkin Park");
  assert.equal(recent[0].id, "kXYiU_JCYtU");
  assert.equal(recent[0].url, "https://music.youtube.com/watch?v=kXYiU_JCYtU");
  assert.match(recent[0].image, /kXYiU_JCYtU/);
  assert.equal(
    recent.some((track) => track.name === "The Fall of Feathers" || track.name === "Liked Music"),
    false,
  );

  const hero = {
    name: "Hero",
    artist: "A",
    album: { name: "", image: "https://i.ytimg.com/vi/hero/hqdefault.jpg" },
    is_playing: false,
    id: "aaaaaaaaaaa",
    videoId: "aaaaaaaaaaa",
    url: "https://music.youtube.com/watch?v=aaaaaaaaaaa",
  };
  const rows = [hero];
  for (let i = 0; i < 9; i += 1) {
    const id = `bbbbbbbbbb${i}`.slice(0, 11);
    rows.push({
      name: i === 3 ? "Hero" : `Track ${i}`,
      artist: i === 3 ? "A" : `Artist ${i}`,
      album: { name: "", image: `https://i.ytimg.com/vi/${id}/hqdefault.jpg` },
      is_playing: false,
      id,
      videoId: id,
    });
  }
  const capped = recentYoutubeMusicTracks(rows);
  assert.equal(capped.length, 8);
  assert.equal(
    capped.some((track) => track.name === "Hero"),
    false,
  );
  assert.equal(capped[0].name, "Track 0");
  assert.equal(capped[0].url, "https://music.youtube.com/watch?v=bbbbbbbbbb0");
});

await run("on repeat keeps tracks played at least twice", async () => {
  const now = 1_700_000_000_000;
  const play = (key, name, artist, playedAt) => ({
    key,
    name,
    artist,
    albumName: "",
    playedAt,
  });
  const summary = buildYoutubeMusicOnRepeat(
    [
      play("99TlTdIPjC0", "The Fall of Feathers", "Martin Rubashov", now - 3_000),
      play("99TlTdIPjC0", "The Fall of Feathers", "Martin Rubashov", now - 2_000),
      play("99TlTdIPjC0", "The Fall of Feathers", "Martin Rubashov", now - 1_000),
      play("kXYiU_JCYtU", "Numb", "Linkin Park", now - 500),
      play("wonderwall::oasis", "Wonderwall", "Oasis", now - 400),
      play("wonderwall::oasis", "Wonderwall", "Oasis", now - 300),
      play("oldtrackkey", "Old", "Old", now - YOUTUBE_MUSIC_HISTORY_WINDOW_MS - 5),
    ],
    now,
  );
  assert.equal(summary.trackedPlaysCount, 6);
  assert.equal(summary.onRepeat.length, 2);
  assert.equal(summary.onRepeat[0].label, "The Fall of Feathers");
  assert.equal(summary.onRepeat[0].subtitle, "Martin Rubashov");
  assert.equal(summary.onRepeat[0].plays, 3);
  assert.equal(
    summary.onRepeat[0].url,
    "https://music.youtube.com/watch?v=99TlTdIPjC0",
  );
  assert.equal(summary.onRepeat[1].label, "Wonderwall");
  assert.equal(summary.onRepeat[1].plays, 2);
  assert.equal(summary.onRepeat[1].url, undefined);
  assert.equal(
    summary.onRepeat.some((item) => item.label === "Numb" || item.plays < 2),
    false,
  );

  const singles = buildYoutubeMusicOnRepeat(
    [play("kXYiU_JCYtU", "Numb", "Linkin Park", now)],
    now,
  );
  assert.equal(singles.onRepeat.length, 0);
  assert.equal(singles.trackedPlaysCount, 1);
});

await run("payload includes liked count, recent tracks, and history stats", async () => {
  const fetch = async (url) => {
    if (String(url).includes("oauth2.googleapis.com/token")) {
      return tokenResponse("liked-tok");
    }
    return jsonResponse(200, likedMusicBrowse("4,278 songs"));
  };

  const result = await fetchYoutubeMusicFromConfig(oauthConfig(), {
    fetch,
    now: () => 1_700_000_000_000,
  });
  assert.equal(result?.likedSongsCount, 4278);
  assert.equal(result?.name, "The Fall of Feathers");
  assert.equal(result?.url, "https://music.youtube.com/watch?v=99TlTdIPjC0");
  assert.equal(result?.recentTracks?.length, 1);
  assert.equal(result?.recentTracks?.[0]?.name, "Numb");
  assert.equal(result?.recentTracks?.[0]?.id, "kXYiU_JCYtU");
  assert.equal(
    result?.recentTracks?.[0]?.url,
    "https://music.youtube.com/watch?v=kXYiU_JCYtU",
  );
  assert.equal(result?.onRepeat, undefined);
  assert.equal(result?.trackedPlaysCount, 2);
  assert.equal(result?.stats?.timeRange, "history");
  assert.ok(result?.stats?.topTracksByMonth?.length);
});

console.log("youtube-music: ok");
