import assert from "node:assert/strict";
import { test } from "node:test";
import {
  articleFromPost,
  articleIdFromUrl,
  articlesFromTimeline,
  buildWritingPayload,
  buildWritingStats,
  firstImageFromHtml,
  comparePublishedDesc,
  estimateReadTime,
  mergeStoredArticles,
  mergeWritingItems,
  mediumKeysMatch,
  mediumPostKey,
  normalizeMediumUrl,
  parseFirstPublishedOnMedium,
  parseXArticlesFile,
  serializeXArticlesFile,
  stripFirstPublishedOnMedium,
  writingItemsFromMedium,
  writingItemsFromX,
} from "./writing-feed.mjs";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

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
  const thisYear = new Date().getFullYear();
  assert.equal(
    payload.stats.postsThisYear,
    items.filter((item) => new Date(item.published_at).getFullYear() === thisYear)
      .length,
  );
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


const realXFile = parseXArticlesFile(
  JSON.parse(
    readFileSync(
      join(dirname(fileURLToPath(import.meta.url)), "../../data/x-articles.json"),
      "utf8",
    ),
  ),
);

const realMediumItems = [
  {
    title: "How I keep improving my personal site",
    pubDate: "2026-11-27 13:07:06",
    link: "https://erbilnas.medium.com/how-i-keep-improving-my-personal-site-aafc6093c9cb?source=rss-c024944475d2------2",
    description:
      "<p>I treat my portfolio as a ecosystem I keep shipping: live Spotify and Trakt data, a curated projects stage, a guestbook with moderation, three languages, and a Coolify deploy on a Hetzner box.</p>",
    thumbnail: "https://cdn-images-1.medium.com/max/1024/personal-site.jpg",
    categories: [
      "self-improvement",
      "portfolio",
      "web-development",
      "software-engineering",
      "nuxtjs",
    ],
  },
  {
    title: "Implementing RTL Support in Baklava: A Deep Dive",
    pubDate: "2024-11-04 07:29:42",
    link: "https://medium.com/trendyol-tech/implementing-rtl-support-in-baklava-a-deep-dive-23a2d4d95674?source=rss-c024944475d2------2",
    description:
      "<figure><img alt=\"\" src=\"https://cdn-images-1.medium.com/max/1024/baklava.jpg\"></figure><p>In today’s interconnected world, creating web applications that cater to a global audience means taking right-to-left languages seriously.</p>",
    thumbnail: "https://cdn-images-1.medium.com/max/1024/baklava.jpg",
    categories: ["design-systems", "css-custom-properties", "baklava", "rtl-design"],
  },
  {
    title: "Vite: Webpack Killer or Something Else?",
    pubDate: "2023-01-24 08:35:17",
    link: "https://medium.com/trendyol-tech/vite-webpack-killer-or-something-else-87019b4aeca2?source=rss-c024944475d2------2",
    description:
      "<p>Vite.js is a rapid development tool for modern web projects. What is Vite? Vite is a build tool and development server that aims to provide a faster and leaner development experience.</p>",
    thumbnail: "https://cdn-images-1.medium.com/max/1024/vite.jpg",
    categories: ["javascript", "frontend", "bundling", "vitejs", "typescript"],
  },
  {
    title: "What’s Web3 Authentication? How Can We Use It?",
    pubDate: "2022-04-13 22:27:56",
    link: "https://medium.com/trendyol-tech/whats-web3-authentication-how-can-we-use-it-4911130869ac?source=rss-c024944475d2------2",
    description:
      "<p>Today, everyone is talking about Web3 (also known as Web 3.0 or the decentralized web) and how passwordless authentication might work in practice.</p>",
    thumbnail: "https://cdn-images-1.medium.com/max/1024/web3.jpg",
    categories: ["passwordless", "auth", "javascript", "web3", "security"],
  },
];

test("normalizeMediumUrl strips query strings and trailing slashes", () => {
  assert.equal(
    normalizeMediumUrl(
      "https://erbilnas.medium.com/how-i-keep-improving-my-personal-site-aafc6093c9cb?source=rss-c024944475d2------2/",
    ),
    "https://erbilnas.medium.com/how-i-keep-improving-my-personal-site-aafc6093c9cb",
  );
  assert.equal(
    normalizeMediumUrl(
      "https://medium.com/trendyol-tech/vite-webpack-killer-or-something-else-87019b4aeca2/",
    ),
    "https://medium.com/trendyol-tech/vite-webpack-killer-or-something-else-87019b4aeca2",
  );
});

test("mediumPostKey matches the same post across different Medium hosts", () => {
  const personal = mediumPostKey(
    "https://erbilnas.medium.com/how-i-keep-improving-my-personal-site-aafc6093c9cb?source=rss",
  );
  const dotted = mediumPostKey(
    "https://medium.com/@erbilnas/how-i-keep-improving-my-personal-site-aafc6093c9cb/",
  );
  assert.equal(personal.slug, "how-i-keep-improving-my-personal-site-aafc6093c9cb");
  assert.equal(personal.id, "aafc6093c9cb");
  assert.equal(mediumKeysMatch(personal, dotted), true);

  const trendyol = mediumPostKey(
    "https://medium.com/trendyol-tech/implementing-rtl-support-in-baklava-a-deep-dive-23a2d4d95674",
  );
  const byIdOnly = mediumPostKey("https://medium.com/p/23a2d4d95674");
  assert.equal(mediumKeysMatch(trendyol, byIdOnly), true);
  assert.equal(mediumKeysMatch(personal, trendyol), false);
});

test("parseFirstPublishedOnMedium reads the real 4-article previews", () => {
  assert.equal(realXFile.articles.length, 4);
  const parsed = realXFile.articles.map((article) =>
    parseFirstPublishedOnMedium(article.preview),
  );
  assert.deepEqual(
    parsed.map((item) => item.publishedAt),
    ["2026-11-27", "2024-11-04", "2023-01-24", "2022-04-13"],
  );
  assert.equal(
    parsed[0].url,
    "https://erbilnas.medium.com/how-i-keep-improving-my-personal-site-aafc6093c9cb",
  );
  assert.equal(
    parsed[1].url,
    "https://medium.com/trendyol-tech/implementing-rtl-support-in-baklava-a-deep-dive-23a2d4d95674",
  );
  assert.equal(
    stripFirstPublishedOnMedium(realXFile.articles[0].preview).startsWith(
      "I treat my portfolio as a ecosystem",
    ),
    true,
  );
  assert.equal(
    /first published on Medium/i.test(
      stripFirstPublishedOnMedium(realXFile.articles[0].preview),
    ),
    false,
  );
});

test("mergeWritingItems dedupes the real 4 Medium republications onto X", () => {
  const items = mergeWritingItems(realMediumItems, realXFile.articles);
  assert.equal(items.length, 4);
  assert.deepEqual(
    items.map((item) => ({
      title: item.title,
      published_at: item.published_at,
      link: item.link,
      source: item.source,
      originalSource: item.originalSource,
    })),
    [
      {
        title: "How I keep improving my personal site",
        published_at: "2026-11-27 13:07:06",
        link: "https://x.com/i/article/2129871927590162432",
        source: "x",
        originalSource: "medium",
      },
      {
        title: "Implementing RTL Support in Baklava: A Deep Dive",
        published_at: "2024-11-04 07:29:42",
        link: "https://x.com/i/article/2129874785010135040",
        source: "x",
        originalSource: "medium",
      },
      {
        title: "Vite: Webpack Killer or Something Else?",
        published_at: "2023-01-24 08:35:17",
        link: "https://x.com/i/article/2129878528313200640",
        source: "x",
        originalSource: "medium",
      },
      {
        title: "What’s Web3 Authentication? How Can We Use It?",
        published_at: "2022-04-13 22:27:56",
        link: "https://x.com/i/article/2129874803993554944",
        source: "x",
        originalSource: "medium",
      },
    ],
  );

  assert.equal(items[0].cover, "https://pbs.twimg.com/media/HY7mL8IWwAAtwZY.jpg");
  assert.deepEqual(items[0].categories, realMediumItems[0].categories);
  assert.ok(items[0].readTime >= writingItemsFromMedium([realMediumItems[0]])[0].readTime);
  assert.equal(/first published on Medium/i.test(items[0].description), false);
  assert.match(items[0].description, /ecosystem I keep shipping/);

  const payload = buildWritingPayload(items);
  assert.equal(payload.source, "x");
  assert.equal(payload.originalSource, "medium");
  assert.equal(payload.recent.length, 4);
  assert.equal(payload.stats.postsInFeed, 4);
  const thisYear = new Date().getFullYear();
  assert.equal(
    payload.stats.postsThisYear,
    items.filter((item) => new Date(item.published_at).getFullYear() === thisYear)
      .length,
  );
  assert.ok(payload.stats.topics.includes("javascript"));
  assert.ok(payload.stats.topics.includes("baklava"));
});

test("mergeWritingItems keeps unmatched Medium and original X items as they are", () => {
  const items = mergeWritingItems(
    [
      mediumItem({
        title: "Only on Medium",
        pubDate: "2021-01-01T00:00:00Z",
        link: "https://medium.com/@erbilnas/only-on-medium-aaaaaaaaaaaa",
      }),
      ...realMediumItems,
    ],
    [
      ...realXFile.articles,
      xArticle({
        id: "original",
        title: "Original X Article",
        preview: "A post that never lived on Medium.",
        url: "https://x.com/i/article/original",
        date: "2026-12-01T00:00:00.000Z",
      }),
    ],
  );
  assert.equal(items.length, 6);
  const onlyMedium = items.find((item) => item.title === "Only on Medium");
  const originalX = items.find((item) => item.title === "Original X Article");
  assert.equal(onlyMedium.source, "medium");
  assert.equal(onlyMedium.link.includes("only-on-medium"), true);
  assert.equal(onlyMedium.originalSource, undefined);
  assert.equal(originalX.source, "x");
  assert.equal(originalX.published_at, "2026-12-01T00:00:00.000Z");
  assert.equal(originalX.originalSource, undefined);
});

test("mergeWritingItems uses the parsed Medium date when the feed has no match", () => {
  const items = mergeWritingItems([], [realXFile.articles[0]]);
  assert.equal(items.length, 1);
  assert.equal(items[0].source, "x");
  assert.equal(items[0].originalSource, "medium");
  assert.equal(items[0].published_at, "2026-11-27");
  assert.equal(items[0].link, realXFile.articles[0].url);
  assert.equal(/first published on Medium/i.test(items[0].description), false);
});

test("firstImageFromHtml reads the first absolute image URL", () => {
  assert.equal(
    firstImageFromHtml(
      '<p>Hi</p><img alt="" src="https://cdn-images-1.medium.com/max/1024/cover.jpg">',
    ),
    "https://cdn-images-1.medium.com/max/1024/cover.jpg",
  );
  assert.equal(firstImageFromHtml('<img src="/relative.jpg">'), undefined);
  assert.equal(firstImageFromHtml(""), undefined);
});

test("writingItemsFromMedium uses thumbnail, then the first content image", () => {
  const [fromThumb] = writingItemsFromMedium([
    mediumItem({ thumbnail: "https://cdn-images-1.medium.com/max/1024/thumb.jpg" }),
  ]);
  assert.equal(fromThumb.cover, "https://cdn-images-1.medium.com/max/1024/thumb.jpg");

  const [fromHtml] = writingItemsFromMedium([
    mediumItem({
      thumbnail: "",
      content: '<img src="https://cdn-images-1.medium.com/max/1024/from-content.jpg">',
    }),
  ]);
  assert.equal(
    fromHtml.cover,
    "https://cdn-images-1.medium.com/max/1024/from-content.jpg",
  );
});

test("buildWritingPayload keeps the latest post cover", () => {
  const payload = buildWritingPayload(
    writingItemsFromMedium([
      mediumItem({ thumbnail: "https://cdn-images-1.medium.com/max/1024/thumb.jpg" }),
    ]),
  );
  assert.equal(payload.cover, "https://cdn-images-1.medium.com/max/1024/thumb.jpg");
});

test("mergeWritingItems falls back to the Medium thumbnail when X has no cover", () => {
  const withoutCover = {
    ...realXFile.articles[0],
    cover: null,
  };
  const [item] = mergeWritingItems([realMediumItems[0]], [withoutCover]);
  assert.equal(item.cover, realMediumItems[0].thumbnail);
  assert.equal(item.link, withoutCover.url);
});
