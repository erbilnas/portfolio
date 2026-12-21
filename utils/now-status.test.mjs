import assert from "node:assert/strict";
import { test } from "node:test";
import {
  githubAvatarUrl,
  githubNowActivity,
  githubRepoOpenGraphUrl,
  httpHref,
  isApiError,
  pickLiveStatus,
  validBlogPost,
  validGithubStats,
  validMusicPlayer,
  validReadingBook,
} from "./now-status.ts";

test("httpHref keeps http(s) URLs and drops unsafe schemes", () => {
  assert.equal(
    httpHref("https://github.com/erbilnas/portfolio"),
    "https://github.com/erbilnas/portfolio",
  );
  assert.equal(httpHref("http://example.com/path"), "http://example.com/path");
  assert.equal(httpHref("javascript:alert(1)"), undefined);
  assert.equal(httpHref("data:text/html,hi"), undefined);
  assert.equal(httpHref("/relative"), undefined);
  assert.equal(httpHref("  "), undefined);
  assert.equal(httpHref(undefined), undefined);
});

test("isApiError only accepts status plus message payloads", () => {
  assert.equal(isApiError({ status: 500, message: "down" }), true);
  assert.equal(isApiError({ title: "Book" }), false);
  assert.equal(isApiError(null), false);
});

test("pickLiveStatus prefers playing music, then game, reading, trakt", () => {
  const music = {
    player: {
      name: "Track",
      artist: "Artist",
      album: { name: "", image: "" },
      is_playing: true,
    },
  };
  assert.deepEqual(
    pickLiveStatus({
      music,
      game: { playing: { title: "Game" }, last_completed: null },
    }),
    { kind: "listening", title: "Track · Artist" },
  );

  assert.deepEqual(
    pickLiveStatus({
      music: {
        player: { ...music.player, is_playing: false },
      },
      game: { playing: { title: "Hades" }, last_completed: null },
    }),
    { kind: "playing", title: "Hades" },
  );

  assert.deepEqual(
    pickLiveStatus({
      reading: { title: "Dune", author: "Herbert", status: "reading" },
      trakt: { title: "Arrival" },
    }),
    { kind: "reading", title: "Dune · Herbert" },
  );

  assert.deepEqual(pickLiveStatus({ trakt: { title: "Arrival" } }), {
    kind: "watching",
    title: "Arrival",
  });
});

test("pickLiveStatus falls back to last played, then idle", () => {
  assert.deepEqual(
    pickLiveStatus({
      music: {
        player: {
          name: "Track",
          artist: "Artist",
          album: { name: "", image: "" },
          is_playing: false,
        },
      },
    }),
    { kind: "lastPlayed", title: "Track · Artist" },
  );
  assert.deepEqual(pickLiveStatus({}), { kind: "idle", title: "" });
});

test("feed validators hide error payloads and empty titles", () => {
  assert.equal(validGithubStats({ status: 500, message: "nope" }), null);
  assert.equal(
    validReadingBook({ status: 500, message: "nope" }),
    null,
  );
  assert.equal(validBlogPost({ status: 404, message: "none" }), null);
  assert.equal(
    validMusicPlayer({
      player: {
        name: "  ",
        artist: "",
        album: { name: "", image: "" },
        is_playing: false,
      },
    }),
    null,
  );
  assert.equal(
    validReadingBook({
      title: "Dune",
      author: "Herbert",
      image: "",
      link: "",
      status: "reading",
    })?.title,
    "Dune",
  );
});

test("githubNowActivity uses real repo and month data only", () => {
  assert.equal(githubNowActivity(null), null);
  assert.equal(
    githubNowActivity({
      username: "erbilnas",
      publicRepos: 1,
      totalContributions: 0,
      commits: 0,
      pullRequests: 0,
      issues: 0,
    }),
    null,
  );

  assert.deepEqual(
    githubNowActivity({
      username: "erbilnas",
      publicRepos: 4,
      totalContributions: 12,
      commits: 9,
      pullRequests: 1,
      issues: 0,
      year: 2026,
      contributionsByMonth: [
        { label: "Nov 2026", count: 0 },
        { label: "Dec 2026", count: 12 },
      ],
      topRepos: [{ label: "portfolio", count: 8, url: "https://github.com/erbilnas/portfolio" }],
    }),
    {
      repo: "portfolio",
      repoUrl: "https://github.com/erbilnas/portfolio",
      username: "erbilnas",
      monthLabel: "Dec 2026",
      monthCount: 12,
      commits: 9,
      year: 2026,
    },
  );
});

test("github image helpers build OpenGraph and avatar URLs", () => {
  assert.equal(
    githubRepoOpenGraphUrl("https://github.com/erbilnas/portfolio"),
    "https://opengraph.githubassets.com/1/erbilnas/portfolio",
  );
  assert.equal(githubRepoOpenGraphUrl("https://example.com/repo"), undefined);
  assert.equal(githubAvatarUrl("erbilnas"), "https://github.com/erbilnas.png");
  assert.equal(githubAvatarUrl("../etc"), undefined);
});
