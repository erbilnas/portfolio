import assert from "node:assert/strict";
import { test } from "node:test";
import {
  buildGamesListBody,
  defaultGamesListUrl,
  discoverGamesListPath,
  gamesListCandidates,
  hltbCompletionDate,
  hltbGameUrl,
  hltbNonJsonMessage,
  isJsonContentType,
  parseBuildId,
  parseHltbTimestamp,
  selectLastCompletedGame,
  summarizeHltbStats,
  toGamesListUrl,
} from "./hltb.ts";
import {
  hltbCoverFileFromUrl,
  hltbCoverFilename,
  isHltbImageContentType,
  loadHltbCover,
  resolveHltbCoverFilename,
  toProxiedHltbCoverPath,
} from "../../utils/hltb-cover.ts";

const HOME_FIXTURE = `<!DOCTYPE html><html><head>
<script src="/_next/static/eyAc7SsT-mE86xHYXQ6bN/_buildManifest.js"></script>
<script id="__NEXT_DATA__" type="application/json">{"props":{"pageProps":{}},"buildId":"eyAc7SsT-mE86xHYXQ6bN","page":"/"}</script>
</head><body>HowLongToBeat</body></html>`;

const MANIFEST_FIXTURE = `
self.__BUILD_MANIFEST = {
  sortedPages: [
    "/api/user/[userId]/follows",
    "/api/user/[userId]/games/bulk",
    "/api/user/[userId]/games/list",
    "/api/user/[userId]/option"
  ]
};
`;

const CHUNK_FIXTURE = `l=await fetch(\`/api/user/\${b}/games/list\`,{method:"POST",body:JSON.stringify({user_id:b,toggleType:K,lists:B})});`;

const CHALLENGE_FIXTURE = `<!doctype html><html><head><title>Client Challenge</title></head><body></body></html>`;

const STATS_FIXTURE = {
  userData: {
    user_id: 82755,
    user_platforms: { platform: ["PC", "Nintendo Switch", "PC"] },
  },
  userStats: {
    userStatsSummary: {
      investedSpAll: 3600,
      investedCoAll: 7200,
      investedMpAll: 0,
      playthroughCount: { totalCompletions: 2 },
      platformTotal: 4,
      releaseChart: [1, 2, 3, 4],
    },
    gameList: [
      { release_year: 1988, platform: "NES" },
      { release_year: 2024, platform: "PC" },
      { release_year: null, platform: "PC" },
    ],
    chart: { platforms: [{ platform: "Ignored", count_total: 1 }] },
  },
};

test("parseBuildId reads the Next build id and ignores the challenge page", () => {
  assert.equal(parseBuildId(HOME_FIXTURE), "eyAc7SsT-mE86xHYXQ6bN");
  assert.equal(parseBuildId(CHALLENGE_FIXTURE), null);
});

test("discoverGamesListPath reads the manifest and the chunk template", () => {
  assert.equal(
    discoverGamesListPath(MANIFEST_FIXTURE),
    "/api/user/[userId]/games/list",
  );
  assert.equal(
    discoverGamesListPath(CHUNK_FIXTURE),
    "/api/user/[userId]/games/list",
  );
  assert.equal(discoverGamesListPath("no api here"), null);
  assert.equal(
    toGamesListUrl("/api/user/[userId]/games/list", 82755),
    "https://howlongtobeat.com/api/user/82755/games/list",
  );
});

test("gamesListCandidates prefers config, then discovery, then the default", () => {
  assert.deepEqual(
    gamesListCandidates(
      "https://howlongtobeat.com/api/old/games/list",
      "https://howlongtobeat.com/api/user/82755/games/list",
    ),
    [
      "https://howlongtobeat.com/api/old/games/list",
      "https://howlongtobeat.com/api/user/82755/games/list",
    ],
  );
  assert.deepEqual(gamesListCandidates(undefined, null), [
    defaultGamesListUrl(),
  ]);
});

test("buildGamesListBody matches the current list filters", () => {
  const body = buildGamesListBody(82755, "playing", "date_updated");
  assert.equal(body.user_id, 82755);
  assert.deepEqual(body.lists, ["playing"]);
  assert.equal(body.sortBy, "date_updated");
  assert.deepEqual(body.platform, { mode: "include", values: [] });
  assert.equal(body.limit, 1);
  assert.equal(buildGamesListBody(82755, "completed", "date_complete", 25).limit, 25);
});

test("selectLastCompletedGame picks the latest completion date", () => {
  const selected = selectLastCompletedGame([
    {
      game_id: 1,
      custom_title: "Older",
      date_complete: "2026-10-20",
      date_updated: "2026-11-02 01:56:16",
    },
    {
      game_id: 2,
      custom_title: "Newest",
      date_complete: "2026-12-25",
      date_updated: "2026-12-24 21:30:04",
    },
    {
      game_id: 3,
      custom_title: "Middle",
      date_complete: "2026-11-18",
      date_updated: "2026-11-18 16:55:05",
    },
  ]);
  assert.equal(selected?.custom_title, "Newest");
  assert.equal(hltbCompletionDate(selected?.date_complete), "2026-12-25");
  assert.equal(hltbGameUrl(selected?.game_id), "https://howlongtobeat.com/game/2");
});

test("selectLastCompletedGame falls back to the latest updated entry when dates are missing", () => {
  const selected = selectLastCompletedGame([
    {
      game_id: 10,
      custom_title: "Undated older",
      date_complete: "0000-00-00",
      date_updated: "2026-07-12 21:40:48",
    },
    {
      game_id: 11,
      custom_title: "Undated newer",
      date_complete: "",
      date_updated: "2026-09-07 16:29:57",
    },
    {
      game_id: 12,
      custom_title: "No stamps",
      date_complete: null,
      date_updated: null,
    },
  ]);
  assert.equal(selected?.custom_title, "Undated newer");
  assert.equal(parseHltbTimestamp("0000-00-00"), null);
  assert.equal(hltbCompletionDate("0000-00-00"), null);
});

test("selectLastCompletedGame prefers a dated completion over a later undated update", () => {
  const selected = selectLastCompletedGame([
    {
      game_id: 20,
      custom_title: "Dated finish",
      date_complete: "2026-08-01",
      date_updated: "2026-08-01 12:00:00",
    },
    {
      game_id: 21,
      custom_title: "Undated but recently touched",
      date_complete: "0000-00-00",
      date_updated: "2026-12-30 09:00:00",
    },
  ]);
  assert.equal(selected?.custom_title, "Dated finish");
});

test("selectLastCompletedGame returns null for an empty list", () => {
  assert.equal(selectLastCompletedGame([]), null);
  assert.equal(selectLastCompletedGame(null), null);
  assert.equal(selectLastCompletedGame(undefined), null);
});

test("non-JSON log names status and content-type only", () => {
  const message = hltbNonJsonMessage(200, "text/html; charset=utf-8");
  assert.equal(message, "HLTB returned non-JSON (status 200, content-type text/html)");
  assert.equal(message.includes("token"), false);
  assert.equal(isJsonContentType("application/json; charset=utf-8"), true);
  assert.equal(isJsonContentType("text/html"), false);
  assert.equal(hltbNonJsonMessage(403, null), "HLTB returned non-JSON (status 403, content-type missing)");
});

test("summarizeHltbStats reads the stats page payload", () => {
  const stats = summarizeHltbStats(STATS_FIXTURE);
  assert.ok(stats);
  assert.equal(stats.totalHours, 3);
  assert.equal(stats.gamesPlayed, 4);
  assert.equal(stats.gamesCompleted, 2);
  assert.equal(stats.completionRate, 50);
  assert.deepEqual(stats.platforms, ["Nintendo Switch", "PC"]);
  assert.deepEqual(
    stats.releaseByYear.map((item) => item.count),
    [1, 0, 0, 0, 1],
  );
  assert.equal(summarizeHltbStats({ userStats: {} }), null);
});

const COVER = "104609_Grand_Theft_Auto_VI.jpg";
const COVER_URL = `https://howlongtobeat.com/games/${COVER}`;

test("cover filename allowlist accepts id files and rejects traversal", () => {
  assert.equal(hltbCoverFilename(COVER), COVER);
  assert.equal(hltbCoverFilename("94075_Metroid_Dread.png"), "94075_Metroid_Dread.png");
  assert.equal(hltbCoverFilename("box.webp"), "box.webp");
  assert.equal(hltbCoverFilename("box.gif"), "box.gif");
  assert.equal(hltbCoverFilename("Game.JPEG"), "Game.JPEG");
  assert.equal(hltbCoverFilename("../secret.jpg"), null);
  assert.equal(hltbCoverFilename("..%2Fsecret.jpg"), null);
  assert.equal(hltbCoverFilename("foo/bar.jpg"), null);
  assert.equal(hltbCoverFilename("foo%2Fbar.jpg"), null);
  assert.equal(hltbCoverFilename("foo%5Cbar.jpg"), null);
  assert.equal(hltbCoverFilename("notes.txt"), null);
  assert.equal(hltbCoverFilename("game.svg"), null);
  assert.equal(hltbCoverFilename("game.jpg?x=1"), null);
  assert.equal(hltbCoverFilename(""), null);

  assert.equal(hltbCoverFileFromUrl(COVER_URL), COVER);
  assert.equal(hltbCoverFileFromUrl("https://evil.example/games/a.jpg"), null);
  assert.equal(
    hltbCoverFileFromUrl("https://howlongtobeat.com.evil.example/games/a.jpg"),
    null,
  );
  assert.equal(
    hltbCoverFileFromUrl("https://www.howlongtobeat.com/games/a.jpg"),
    null,
  );
  assert.equal(hltbCoverFileFromUrl("http://howlongtobeat.com/games/a.jpg"), null);
  assert.equal(
    hltbCoverFileFromUrl("https://user@howlongtobeat.com/games/a.jpg"),
    null,
  );
  assert.equal(hltbCoverFileFromUrl(`${COVER_URL}?x=1`), null);
  assert.equal(
    hltbCoverFileFromUrl("https://howlongtobeat.com/games/foo%2Fbar.jpg"),
    null,
  );
  assert.equal(
    hltbCoverFileFromUrl("https://howlongtobeat.com/not-games/a.jpg"),
    null,
  );

  assert.equal(toProxiedHltbCoverPath(COVER_URL), `/api/hltb-cover/${COVER}`);
  assert.equal(
    toProxiedHltbCoverPath("https://i.scdn.co/image/abc"),
    "https://i.scdn.co/image/abc",
  );

  assert.equal(
    resolveHltbCoverFilename(`/api/hltb-cover/${COVER}`, COVER),
    COVER,
  );
  assert.equal(resolveHltbCoverFilename(`/api/hltb-cover/a.jpg?x=1`, "a.jpg"), null);
  assert.equal(
    resolveHltbCoverFilename("/api/hltb-cover/foo%2Fbar.jpg", "foo/bar.jpg"),
    null,
  );
  assert.equal(
    resolveHltbCoverFilename("/api/hltb-cover/../secret.jpg", "../secret.jpg"),
    null,
  );
  assert.equal(resolveHltbCoverFilename("/api/hltb-cover/notes.txt", "notes.txt"), null);
});

test("cover content-type accepts images and rejects the html challenge", () => {
  assert.equal(isHltbImageContentType("image/jpeg"), true);
  assert.equal(isHltbImageContentType("image/png; charset=binary"), true);
  assert.equal(isHltbImageContentType("image/webp"), true);
  assert.equal(isHltbImageContentType("text/html"), false);
  assert.equal(isHltbImageContentType("text/html; charset=utf-8"), false);
  assert.equal(isHltbImageContentType("application/octet-stream"), false);
  assert.equal(isHltbImageContentType("image/svg+xml"), false);
  assert.equal(isHltbImageContentType(null), false);
});

test("loadHltbCover returns image bytes and drops html", async () => {
  const jpeg = Uint8Array.from([0xff, 0xd8, 0xff, 0xd9]);
  const ok = await loadHltbCover(COVER, async (url, init) => {
    assert.equal(url, COVER_URL);
    const accept = new Headers(init?.headers).get("accept") ?? "";
    assert.equal(accept.startsWith("image/jpeg"), true);
    return new Response(jpeg, {
      status: 200,
      headers: { "content-type": "image/jpeg" },
    });
  });
  assert.equal(ok.ok, true);
  if (ok.ok) {
    assert.equal(ok.contentType, "image/jpeg");
    assert.deepEqual(ok.body, jpeg);
  }

  const html = await loadHltbCover(COVER, async () => {
    return new Response("<!DOCTYPE html><title>Client Challenge</title>", {
      status: 200,
      headers: { "content-type": "text/html; charset=utf-8" },
    });
  });
  assert.equal(html.ok, false);
  if (!html.ok) assert.equal(html.status, 502);

  const disguised = await loadHltbCover(COVER, async () => {
    return new Response("<html>challenge</html>", {
      status: 200,
      headers: { "content-type": "image/jpeg" },
    });
  });
  assert.equal(disguised.ok, false);
  if (!disguised.ok) assert.equal(disguised.status, 502);

  const missing = await loadHltbCover(COVER, async () => {
    return new Response(null, { status: 404 });
  });
  assert.equal(missing.ok, false);
  if (!missing.ok) assert.equal(missing.status, 404);
});

test("loadHltbCover does not fetch an invalid path and caps the body", async () => {
  const bad = await loadHltbCover("../secret.jpg", async () => {
    throw new Error("fetcher should not run");
  });
  assert.equal(bad.ok, false);
  if (!bad.ok) assert.equal(bad.status, 400);

  let pulls = 0;
  const oversized = await loadHltbCover(COVER, async () => {
    const stream = new ReadableStream({
      pull(controller) {
        pulls += 1;
        // Infinite on purpose: the reader has to stop at the byte cap.
        controller.enqueue(new Uint8Array(1024 * 1024));
      },
    });
    return new Response(stream, {
      status: 200,
      headers: { "content-type": "image/png" },
    });
  });
  assert.equal(oversized.ok, false);
  if (!oversized.ok) assert.equal(oversized.status, 502);
  assert.ok(pulls > 0 && pulls <= 8, `stopped after ${pulls} chunks`);
});
