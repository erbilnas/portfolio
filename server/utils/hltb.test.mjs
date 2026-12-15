import assert from "node:assert/strict";
import { test } from "node:test";
import {
  buildGamesListBody,
  defaultGamesListUrl,
  discoverGamesListPath,
  gamesListCandidates,
  hltbNonJsonMessage,
  isJsonContentType,
  parseBuildId,
  summarizeHltbStats,
  toGamesListUrl,
} from "./hltb.ts";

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
