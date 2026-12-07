import assert from "node:assert/strict";
import { test } from "node:test";
import {
  articleFromPost,
  articleIdFromUrl,
  articlesFromTimeline,
  buildWritingPayload,
  buildWritingStats,
  comparePublishedDesc,
  estimateReadTime,
  mergeStoredArticles,
  mergeWritingItems,
  parseXArticlesFile,
  serializeXArticlesFile,
  writingItemsFromMedium,
  writingItemsFromX,
} from "./writing-feed.mjs";

const mediumItem = (overrides = {}) => ({
  title: "Medium post",
  pubDate: "2026-11-27T13:07:06Z",
  link: "https://erbilnas.medium.com/how-i-keep-improving-my-personal-site-aafc6093c9cb",
  description: "<p>I treat my portfolio as an ecosystem I keep shipping.</p>",
  content: "",
  categories: ["nuxtjs", "web-development"],
  ...overrides,
});

const xArticle = (overrides = {}) => ({
  id: "2129884382924328961",
  title: "How I keep improving my personal site",
  preview: "I treat my portfolio as an ecosystem I keep shipping.",
  url: "https://x.com/i/article/2129884382924328961",
  cover: "https://pbs.twimg.com/media/example.jpg",
  date: "2026-12-07T11:04:23.000Z",
  ...overrides,
});

test("estimateReadTime counts words and ignores markup", () => {
  assert.equal(estimateReadTime(""), 0);
  assert.equal(estimateReadTime(undefined), 0);
  assert.equal(estimateReadTime("<p>one two three four</p>"), 1);
  const words = Array.from({ length: 200 }, () => "word").join(" ");
  assert.equal(estimateReadTime(words), 1);
  assert.equal(estimateReadTime(`${words} extra`), 2);
});

test("parseXArticlesFile accepts empty, array, and wrapped shapes", () => {
  assert.deepEqual(parseXArticlesFile(null), { articles: [] });
  assert.deepEqual(parseXArticlesFile(undefined), { articles: [] });
  assert.deepEqual(parseXArticlesFile("nope"), { articles: [] });
  assert.equal(parseXArticlesFile([]).articles.length, 0);
  const fromArray = parseXArticlesFile([
    xArticle(),
    { title: "", url: "https://x.com/i/article/1" },
  ]);
  assert.equal(fromArray.articles.length, 1);
  assert.equal(fromArray.articles[0].title, xArticle().title);

  const wrapped = parseXArticlesFile({
    updatedAt: "2026-12-07T00:00:00.000Z",
    newestId: "99",
    articles: [xArticle({ cover: "  " })],
  });
  assert.equal(wrapped.newestId, "99");
  assert.equal(wrapped.articles[0].cover, null);
});

test("articleFromPost reads title, preview, article URL, and cover", () => {
  const mediaByKey = new Map([
    ["3_cover", { url: "https://pbs.twimg.com/media/cover.jpg" }],
  ]);
  const parsed = articleFromPost(
    {
      id: "2129894788317270408",
      created_at: "2026-12-07T11:04:23.000Z",
      article: {
        title: "A long-form Article",
        preview_text: "The opening lines.",
        cover_media: "3_cover",
      },
      entities: {
        urls: [
          {
            expanded_url: "https://x.com/i/article/2129884382924328961?s=20",
            display_url: "x.com/i/article/2129…",
          },
        ],
      },
    },
    mediaByKey,
  );
  assert.equal(parsed.title, "A long-form Article");
  assert.equal(parsed.preview, "The opening lines.");
  assert.equal(parsed.url, "https://x.com/i/article/2129884382924328961");
  assert.equal(parsed.cover, "https://pbs.twimg.com/media/cover.jpg");
  assert.equal(parsed.id, "2129884382924328961");
  assert.equal(parsed.date, "2026-12-07T11:04:23.000Z");
});

test("articleFromPost skips regular posts and falls back to the status URL", () => {
  assert.equal(articleFromPost({ id: "1", text: "hello" }), null);
  assert.equal(articleFromPost({ id: "1", article: { preview_text: "x" } }), null);
  const fallback = articleFromPost({
    id: "42",
    created_at: "2026-01-01T00:00:00.000Z",
    article: { title: "Draft published" },
  });
  assert.equal(fallback.url, "https://x.com/i/status/42");
  assert.equal(fallback.id, "42");
});

test("articleIdFromUrl extracts the article id", () => {
  assert.equal(
    articleIdFromUrl("https://x.com/i/article/2129884382924328961"),
    "2129884382924328961",
  );
  assert.equal(articleIdFromUrl("https://x.com/erbilnas/status/1"), undefined);
});

test("articlesFromTimeline filters to X Articles and hydrates cover media", () => {
  const found = articlesFromTimeline({
    data: [
      { id: "1", text: "not an article" },
      {
        id: "2",
        created_at: "2026-12-01T00:00:00.000Z",
        article: {
          title: "One",
          preview_text: "Hi",
          cover_media: "3_a",
        },
        entities: {
          urls: [{ expanded_url: "https://x.com/i/article/111" }],
        },
      },
    ],
    includes: {
      media: [{ media_key: "3_a", preview_image_url: "https://pbs.twimg.com/media/a.jpg" }],
    },
  });
  assert.equal(found.length, 1);
  assert.equal(found[0].title, "One");
  assert.equal(found[0].cover, "https://pbs.twimg.com/media/a.jpg");
});

test("mergeStoredArticles keeps history and lets a fresh fetch win", () => {
  const existing = [
    xArticle({ id: "old", url: "https://x.com/i/article/old", title: "Old", date: "2026-01-01T00:00:00.000Z" }),
    xArticle({ title: "Stale title", preview: "stale" }),
  ];
  const incoming = [xArticle({ title: "Updated title", preview: "fresh" })];
  const merged = mergeStoredArticles(existing, incoming);
  assert.equal(merged.length, 2);
  assert.equal(merged[0].title, "Updated title");
  assert.equal(merged[0].preview, "fresh");
  assert.equal(merged[1].id, "old");
});

test("mergeWritingItems sorts Medium and X posts by date, newest first", () => {
  const items = mergeWritingItems(
    [
      mediumItem({ title: "Older Medium", pubDate: "2024-11-04T07:29:42Z" }),
      mediumItem({ title: "Nov Medium", pubDate: "2026-11-27T13:07:06Z" }),
    ],
    [
      xArticle({ title: "Dec X", date: "2026-12-07T11:04:23.000Z" }),
      xArticle({
        id: "bad-date",
        url: "https://x.com/i/article/bad",
        title: "Undated",
        date: "not-a-date",
      }),
    ],
  );
  assert.deepEqual(
    items.map((item) => item.title),
    ["Dec X", "Nov Medium", "Older Medium", "Undated"],
  );
  assert.deepEqual(
    items.map((item) => item.source),
    ["x", "medium", "medium", "x"],
  );
});

test("mergeWritingItems works when the X list is empty", () => {
  const items = mergeWritingItems([mediumItem()], []);
  assert.equal(items.length, 1);
  assert.equal(items[0].source, "medium");
  assert.equal(items[0].title, "Medium post");
});

test("mergeWritingItems works when Medium is empty and X has posts", () => {
  const items = mergeWritingItems([], [xArticle()]);
  assert.equal(items.length, 1);
  assert.equal(items[0].source, "x");
  assert.equal(items[0].link, xArticle().url);
});

test("buildWritingPayload returns the newest post, recent slice, and stats", () => {
  const items = mergeWritingItems(
    [
      mediumItem({ title: "M1", pubDate: "2026-01-02T00:00:00Z" }),
      mediumItem({
        title: "M2",
        pubDate: "2025-06-01T00:00:00Z",
        categories: ["css"],
      }),
    ],
    [xArticle({ title: "X1", date: "2026-12-01T00:00:00.000Z" })],
  );
  const payload = buildWritingPayload(items);
  assert.equal(payload.title, "X1");
  assert.equal(payload.source, "x");
  assert.equal(payload.recent.length, 3);
  assert.equal(payload.recent[0].source, "x");
  assert.equal(payload.stats.postsInFeed, 3);
  assert.equal(payload.stats.postsThisYear, 2);
  assert.ok(payload.stats.topics.includes("nuxtjs"));
  assert.ok(payload.stats.topics.includes("css"));
  assert.equal(buildWritingPayload([]), null);
});

test("buildWritingStats counts only this calendar year", () => {
  const stats = buildWritingStats(
    writingItemsFromMedium([
      mediumItem({ pubDate: "2024-11-04T07:29:42Z" }),
      mediumItem({ pubDate: `${new Date().getFullYear()}-02-01T00:00:00Z` }),
    ]),
  );
  assert.equal(stats.postsInFeed, 2);
  assert.equal(stats.postsThisYear, 1);
  assert.ok(stats.averageReadTime >= 1);
});

test("writingItemsFromX maps the committed JSON shape", () => {
  const [item] = writingItemsFromX([xArticle()]);
  assert.equal(item.source, "x");
  assert.equal(item.link, xArticle().url);
  assert.equal(item.description, xArticle().preview);
  assert.deepEqual(item.categories, []);
});

test("serializeXArticlesFile is a no-op when articles and newestId are unchanged", () => {
  const previous = { newestId: "10", articles: [xArticle()] };
  assert.equal(
    serializeXArticlesFile(previous, { newestId: "10", articles: [xArticle()] }, "2026-12-07T00:00:00.000Z"),
    null,
  );
  const written = serializeXArticlesFile(
    previous,
    { newestId: "11", articles: [xArticle(), xArticle({ id: "11", url: "https://x.com/i/article/11", title: "New", date: "2026-12-08T00:00:00.000Z" })] },
    "2026-12-07T00:00:00.000Z",
  );
  assert.match(written, /"newestId": "11"/);
  assert.match(written, /"updatedAt": "2026-12-07T00:00:00.000Z"/);
  const parsed = JSON.parse(written);
  assert.equal(parsed.articles.length, 2);
});

test("comparePublishedDesc prefers valid dates over invalid ones", () => {
  const rows = [
    { published_at: "nope" },
    { published_at: "2026-01-01T00:00:00.000Z" },
  ].sort(comparePublishedDesc);
  assert.equal(rows[0].published_at, "2026-01-01T00:00:00.000Z");
});
