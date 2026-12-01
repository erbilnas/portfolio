import assert from "node:assert/strict";
import { createHash } from "node:crypto";

/**
 * Mirrors parseYoutubeMusicHistory flex-column walk without Nitro imports.
 * Keep in sync with server/utils/youtube-music.ts if the shape changes.
 */
function parseFixture(data) {
  const items = [];
  const walk = (node) => {
    if (!node || typeof node !== "object") return;
    if (Array.isArray(node)) {
      for (const item of node) walk(item);
      return;
    }
    if (node.musicResponsiveListItemRenderer) {
      items.push(node.musicResponsiveListItemRenderer);
    }
    for (const value of Object.values(node)) walk(value);
  };
  walk(data);

  for (const renderer of items) {
    const flex = renderer.flexColumns ?? [];
    const runs = (i) =>
      flex[i]?.musicResponsiveListItemFlexColumnRenderer?.text?.runs ?? [];
    const name = (runs(0).map((r) => r.text ?? "").join("") || "").trim();
    if (!name) continue;
    const secondary = runs(1)
      .map((r) => (r.text ?? "").trim())
      .filter((t) => t && t !== "•" && t !== "·")
      .filter((t) => !/^\d+:\d{2}$/.test(t));
    const thumbs =
      renderer.thumbnail?.musicThumbnailRenderer?.thumbnail?.thumbnails ?? [];
    return {
      name,
      artist: secondary[0] ?? "",
      album: {
        name: secondary[1] ?? "",
        image: thumbs.at(-1)?.url ?? "",
      },
      is_playing: false,
    };
  }
  return null;
}

/** Mirrors parseDatasyncId in youtube-music.ts */
function parseDatasyncId(raw) {
  const value = String(raw ?? "").trim();
  if (!value) return { userSessionId: null, delegatedSessionId: null };

  const sep = value.indexOf("||");
  if (sep === -1) {
    return { userSessionId: value, delegatedSessionId: null };
  }

  const first = value.slice(0, sep).trim();
  const second = value.slice(sep + 2).trim();
  if (second) {
    return { userSessionId: second, delegatedSessionId: first || null };
  }
  return { userSessionId: first || null, delegatedSessionId: null };
}

/** Mirrors sapisidAuthorization hash body selection. */
function sapisidDigest(timestamp, sid, origin, userSessionId) {
  const input = userSessionId
    ? `${userSessionId} ${timestamp} ${sid} ${origin}`
    : `${timestamp} ${sid} ${origin}`;
  return createHash("sha1").update(input).digest("hex");
}

const fixture = {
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
                        {
                          musicResponsiveListItemRenderer: {
                            flexColumns: [
                              {
                                musicResponsiveListItemFlexColumnRenderer: {
                                  text: {
                                    runs: [{ text: "Wonderwall" }],
                                  },
                                },
                              },
                              {
                                musicResponsiveListItemFlexColumnRenderer: {
                                  text: {
                                    runs: [
                                      { text: "Oasis" },
                                      { text: " · " },
                                      { text: "What's the Story" },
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
                                  thumbnails: [
                                    { url: "https://i.ytimg.com/vi/x/hqdefault.jpg" },
                                  ],
                                },
                              },
                            },
                          },
                        },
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

const track = parseFixture(fixture);
assert.equal(track?.name, "Wonderwall");
assert.equal(track?.artist, "Oasis");
assert.equal(track?.album.name, "What's the Story");
assert.match(track?.album.image ?? "", /ytimg/);

const primary = parseDatasyncId("user-session-id||");
assert.equal(primary.userSessionId, "user-session-id");
assert.equal(primary.delegatedSessionId, null);

const brand = parseDatasyncId("delegated-id||user-session-id");
assert.equal(brand.userSessionId, "user-session-id");
assert.equal(brand.delegatedSessionId, "delegated-id");

const bare = parseDatasyncId("just-user");
assert.equal(bare.userSessionId, "just-user");
assert.equal(bare.delegatedSessionId, null);

// Regression: taking split("||")[0] on brand accounts hashes the delegated id.
assert.notEqual(
  brand.userSessionId,
  "delegated-id||user-session-id".split("||")[0],
);

const ts = 1700000000;
const sapisid = "abc";
const origin = "https://music.youtube.com";
const userSessionId = "user-session-id";

const classicDigest = sapisidDigest(ts, sapisid, origin, null);
assert.equal(
  classicDigest,
  createHash("sha1").update(`${ts} ${sapisid} ${origin}`).digest("hex"),
);

const modernDigest = sapisidDigest(ts, sapisid, origin, userSessionId);
assert.equal(
  modernDigest,
  createHash("sha1")
    .update(`${userSessionId} ${ts} ${sapisid} ${origin}`)
    .digest("hex"),
);
assert.notEqual(classicDigest, modernDigest);

const modernHeader = `SAPISIDHASH ${ts}_${modernDigest}_u`;
assert.match(modernHeader, /_u$/);
assert.equal(
  modernHeader,
  `SAPISIDHASH ${ts}_${createHash("sha1")
    .update(`${userSessionId} ${ts} ${sapisid} ${origin}`)
    .digest("hex")}_u`,
);

/** Mirrors buildYoutubeMusicStatsFromHistory ranking. */
function rankStats(tracks) {
  const artists = new Map();
  const songs = new Map();
  for (const track of tracks) {
    artists.set(track.artist, (artists.get(track.artist) ?? 0) + 1);
    songs.set(track.name, (songs.get(track.name) ?? 0) + 1);
  }
  const topArtist = [...artists.entries()].sort((a, b) => b[1] - a[1])[0];
  const topTrack = [...songs.entries()].sort((a, b) => b[1] - a[1])[0];
  return { topArtist, topTrack, artistCount: artists.size, trackCount: songs.size };
}

const ranked = rankStats([
  { name: "A", artist: "Oasis" },
  { name: "B", artist: "Oasis" },
  { name: "A", artist: "Oasis" },
  { name: "C", artist: "Blur" },
]);
assert.equal(ranked.topArtist[0], "Oasis");
assert.equal(ranked.topArtist[1], 3);
assert.equal(ranked.topTrack[0], "A");
assert.equal(ranked.topTrack[1], 2);

console.log("youtube-music: ok");
