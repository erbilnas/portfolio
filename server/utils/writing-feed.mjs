/** Shared writing-feed helpers for /api/blog and the X Articles sync script. */

export const WORDS_PER_MINUTE = 200;

/**
 * @param {string | undefined} htmlOrText
 * @returns {number}
 */
export const estimateReadTime = (htmlOrText) => {
  if (!htmlOrText) return 0;
  const cleanText = String(htmlOrText)
    .replace(/<[^>]*>/g, "")
    .replace(/[^\w\s]|_/g, "")
    .replace(/\s+/g, " ")
    .trim();
  const wordCount = cleanText
    .split(" ")
    .filter((word) => word.length > 0).length;
  return Math.ceil(wordCount / WORDS_PER_MINUTE);
};

/**
 * @param {string | undefined} value
 * @returns {number}
 */
export const publishedAtMs = (value) => {
  if (!value) return Number.NaN;
  const ms = new Date(value).getTime();
  return Number.isNaN(ms) ? Number.NaN : ms;
};

/**
 * @param {{ published_at?: string }} a
 * @param {{ published_at?: string }} b
 */
export const comparePublishedDesc = (a, b) => {
  const aMs = publishedAtMs(a.published_at);
  const bMs = publishedAtMs(b.published_at);
  const aOk = !Number.isNaN(aMs);
  const bOk = !Number.isNaN(bMs);
  if (aOk && bOk && aMs !== bMs) return bMs - aMs;
  if (aOk && !bOk) return -1;
  if (!aOk && bOk) return 1;
  return 0;
};

/**
 * @param {unknown} raw
 * @returns {{ title: string, preview: string, url: string, cover: string | null, date: string, id?: string }}
 */
const normalizeStoredArticle = (raw) => {
  if (!raw || typeof raw !== "object") return null;
  const item = /** @type {Record<string, unknown>} */ (raw);
  const title = typeof item.title === "string" ? item.title.trim() : "";
  const url = typeof item.url === "string" ? item.url.trim() : "";
  if (!title || !url) return null;
  const preview = typeof item.preview === "string" ? item.preview : "";
  const cover =
    typeof item.cover === "string" && item.cover.trim()
      ? item.cover.trim()
      : null;
  const date = typeof item.date === "string" ? item.date : "";
  const id = typeof item.id === "string" && item.id.trim() ? item.id.trim() : undefined;
  return { title, preview, url, cover, date, ...(id ? { id } : {}) };
};

/**
 * @param {unknown} raw
 * @returns {{ updatedAt?: string, newestId?: string, articles: ReturnType<typeof normalizeStoredArticle>[] }}
 */
export const parseXArticlesFile = (raw) => {
  if (raw == null) return { articles: [] };
  if (Array.isArray(raw)) {
    return {
      articles: raw.map(normalizeStoredArticle).filter(Boolean),
    };
  }
  if (typeof raw !== "object") return { articles: [] };
  const doc = /** @type {Record<string, unknown>} */ (raw);
  const articles = Array.isArray(doc.articles)
    ? doc.articles.map(normalizeStoredArticle).filter(Boolean)
    : [];
  const updatedAt =
    typeof doc.updatedAt === "string" ? doc.updatedAt : undefined;
  const newestId =
    typeof doc.newestId === "string" && doc.newestId.trim()
      ? doc.newestId.trim()
      : undefined;
  return { updatedAt, newestId, articles };
};

/**
 * @param {string} [url]
 * @returns {string | undefined}
 */
export const articleIdFromUrl = (url) => {
  if (!url) return undefined;
  const match = String(url).match(/x\.com\/i\/article\/(\d+)/i);
  return match?.[1];
};

/**
 * @param {Record<string, unknown>} post
 * @param {Map<string, { url?: string, preview_image_url?: string }>} mediaByKey
 */
export const articleFromPost = (post, mediaByKey = new Map()) => {
  const article = post?.article;
  if (!article || typeof article !== "object") return null;
  const art = /** @type {Record<string, unknown>} */ (article);
  const title =
    (typeof art.title === "string" && art.title.trim()) ||
    (typeof post.article_title === "string" && post.article_title.trim()) ||
    "";
  if (!title) return null;

  const urls =
    post.entities && typeof post.entities === "object"
      ? /** @type {Record<string, unknown>} */ (post.entities).urls
      : undefined;
  const urlList = Array.isArray(urls) ? urls : [];
  let articleUrl = "";
  for (const entry of urlList) {
    if (!entry || typeof entry !== "object") continue;
    const candidate =
      (typeof entry.expanded_url === "string" && entry.expanded_url) ||
      (typeof entry.unwound_url === "string" && entry.unwound_url) ||
      "";
    if (/x\.com\/i\/article\/\d+/i.test(candidate)) {
      articleUrl = candidate.split("?")[0];
      break;
    }
  }
  if (!articleUrl) {
    const postId = typeof post.id === "string" ? post.id : "";
    if (postId) articleUrl = `https://x.com/i/status/${postId}`;
  }
  if (!articleUrl) return null;

  const coverKey = typeof art.cover_media === "string" ? art.cover_media : "";
  const media = coverKey ? mediaByKey.get(coverKey) : undefined;
  const cover =
    (media?.url && String(media.url)) ||
    (media?.preview_image_url && String(media.preview_image_url)) ||
    null;

  const preview =
    (typeof art.preview_text === "string" && art.preview_text) ||
    (typeof art.previewText === "string" && art.previewText) ||
    "";

  const date = typeof post.created_at === "string" ? post.created_at : "";
  const id = articleIdFromUrl(articleUrl) || (typeof post.id === "string" ? post.id : undefined);

  return {
    ...(id ? { id } : {}),
    title,
    preview,
    url: articleUrl,
    cover,
    date,
  };
};

/**
 * @param {{ data?: unknown[], includes?: { media?: unknown[] } }} apiResponse
 */
export const articlesFromTimeline = (apiResponse) => {
  const mediaByKey = new Map();
  const media = apiResponse?.includes?.media;
  if (Array.isArray(media)) {
    for (const item of media) {
      if (!item || typeof item !== "object") continue;
      const row = /** @type {Record<string, unknown>} */ (item);
      if (typeof row.media_key === "string") {
        mediaByKey.set(row.media_key, row);
      }
    }
  }
  const posts = Array.isArray(apiResponse?.data) ? apiResponse.data : [];
  return posts.map((post) => articleFromPost(post, mediaByKey)).filter(Boolean);
};

/**
 * Union incoming articles into the stored list. Incoming wins on the same
 * id/url; previously stored articles that were not in this fetch are kept.
 * @param {ReturnType<typeof normalizeStoredArticle>[]} existing
 * @param {ReturnType<typeof normalizeStoredArticle>[]} incoming
 */
export const mergeStoredArticles = (existing, incoming) => {
  const byKey = new Map();
  const keyFor = (item) => item.id || item.url;
  for (const item of existing) {
    if (item) byKey.set(keyFor(item), item);
  }
  for (const item of incoming) {
    if (!item) continue;
    const prev = byKey.get(keyFor(item));
    byKey.set(keyFor(item), prev ? { ...prev, ...item } : item);
  }
  return [...byKey.values()].sort((a, b) =>
    comparePublishedDesc({ published_at: a.date }, { published_at: b.date }),
  );
};

/**
 * @param {object[]} mediumItems
 * @returns {object[]}
 */
export const writingItemsFromMedium = (mediumItems) => {
  if (!Array.isArray(mediumItems)) return [];
  return mediumItems
    .filter((item) => item && item.title && item.link)
    .map((item) => ({
      title: item.title,
      link: item.link,
      published_at: item.pubDate,
      description: item.description || item.content || "",
      categories: Array.isArray(item.categories)
        ? item.categories.filter(Boolean)
        : [],
      readTime: estimateReadTime(item.description || item.content),
      source: "medium",
    }));
};

/**
 * @param {ReturnType<typeof normalizeStoredArticle>[]} articles
 * @returns {object[]}
 */
export const writingItemsFromX = (articles) => {
  if (!Array.isArray(articles)) return [];
  return articles
    .filter((item) => item && item.title && item.url)
    .map((item) => ({
      title: item.title,
      link: item.url,
      published_at: item.date,
      description: item.preview || "",
      categories: [],
      readTime: estimateReadTime(item.preview),
      source: "x",
      cover: item.cover || undefined,
    }));
};

/**
 * @param {object[]} mediumItems
 * @param {ReturnType<typeof normalizeStoredArticle>[]} xArticles
 */
export const mergeWritingItems = (mediumItems, xArticles) => {
  return [
    ...writingItemsFromMedium(mediumItems),
    ...writingItemsFromX(xArticles),
  ].sort(comparePublishedDesc);
};

/**
 * @param {object[]} items
 */
export const buildWritingStats = (items) => {
  const currentYear = new Date().getFullYear();
  const topicCounts = new Map();
  let readTimeSum = 0;
  let postsThisYear = 0;

  for (const item of items) {
    const published = new Date(item.published_at);
    if (
      !Number.isNaN(published.getTime()) &&
      published.getFullYear() === currentYear
    ) {
      postsThisYear += 1;
    }

    readTimeSum += item.readTime || estimateReadTime(item.description);

    for (const category of item.categories ?? []) {
      const topic = String(category).trim();
      if (!topic) continue;
      topicCounts.set(topic, (topicCounts.get(topic) ?? 0) + 1);
    }
  }

  const topics = [...topicCounts.entries()]
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
    .slice(0, 6)
    .map(([topic]) => topic);

  return {
    postsInFeed: items.length,
    postsThisYear,
    averageReadTime:
      items.length > 0 ? Math.max(1, Math.round(readTimeSum / items.length)) : 0,
    topics,
  };
};

/**
 * @param {object[]} items
 */
export const buildWritingPayload = (items) => {
  if (!items.length) return null;
  const recentPost = items[0];
  return {
    title: recentPost.title,
    link: recentPost.link,
    published_at: recentPost.published_at,
    description: recentPost.description,
    categories: (recentPost.categories ?? []).filter(Boolean),
    readTime: recentPost.readTime ?? estimateReadTime(recentPost.description),
    source: recentPost.source,
    stats: buildWritingStats(items),
    recent: items.slice(0, 5).map((item) => ({
      title: item.title,
      link: item.link,
      published_at: item.published_at,
      readTime: item.readTime ?? estimateReadTime(item.description),
      source: item.source,
    })),
  };
};

/**
 * Stable JSON for the committed X Articles file. Returns null when the
 * article list and newestId are unchanged (ignore updatedAt).
 * @param {{ articles: object[], newestId?: string, updatedAt?: string }} previous
 * @param {{ articles: object[], newestId?: string }} next
 * @param {string} updatedAt
 */
export const serializeXArticlesFile = (previous, next, updatedAt) => {
  const articles = next.articles ?? [];
  const newestId = next.newestId;
  const prevArticles = previous?.articles ?? [];
  const sameArticles =
    JSON.stringify(articles) === JSON.stringify(prevArticles);
  const sameNewest = (previous?.newestId || undefined) === (newestId || undefined);
  if (sameArticles && sameNewest) return null;
  const doc = {
    updatedAt,
    ...(newestId ? { newestId } : {}),
    articles,
  };
  return `${JSON.stringify(doc, null, 2)}\n`;
};
