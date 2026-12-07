#!/usr/bin/env bun
/**
 * Fetch @erbilnas X Articles via API v2 user timeline and write data/x-articles.json.
 * Exits 0 with a notice when X_BEARER_TOKEN is missing. Never prints the token.
 * A missing data/ directory or JSON file is treated as an empty list.
 */
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import {
  articlesFromTimeline,
  mergeStoredArticles,
  parseXArticlesFile,
  serializeXArticlesFile,
} from "../server/utils/writing-feed.mjs";

const USER_ID = process.env.X_USER_ID || "1011895315832721408";
const MAX_PAGES = Number(process.env.X_ARTICLES_MAX_PAGES || 3);
const MAX_RESULTS = 100;
const API_BASE = "https://api.x.com/2";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
export const defaultOutFile = join(root, "data", "x-articles.json");

export const loadExistingXArticles = async (file = defaultOutFile) => {
  try {
    const raw = await readFile(file, "utf8");
    return parseXArticlesFile(JSON.parse(raw));
  } catch (error) {
    if (error && error.code === "ENOENT") return { articles: [] };
    throw error;
  }
};

export const writeXArticlesFile = async (file, serialized) => {
  await mkdir(dirname(file), { recursive: true });
  await writeFile(file, serialized, "utf8");
};

const fetchPage = async (token, params, attempt = 1) => {
  const url = new URL(`${API_BASE}/users/${USER_ID}/tweets`);
  for (const [key, value] of Object.entries(params)) {
    if (value != null && value !== "") url.searchParams.set(key, String(value));
  }

  const response = await fetch(url, {
    headers: {
      Authorization: `Bearer ${token}`,
      "User-Agent": "erbilnas-portfolio-x-articles-sync",
    },
  });

  if (response.status === 429 && attempt <= 3) {
    const retryAfter = Number(response.headers.get("retry-after"));
    const waitMs = Number.isFinite(retryAfter)
      ? Math.min(retryAfter * 1000, 60_000)
      : 5_000 * attempt;
    console.log(`X API rate-limited (429); retrying in ${Math.round(waitMs / 1000)}s.`);
    await new Promise((resolve) => setTimeout(resolve, waitMs));
    return fetchPage(token, params, attempt + 1);
  }

  if (!response.ok) {
    throw new Error(`X API request failed with status ${response.status}`);
  }

  return response.json();
};

const sync = async () => {
  const token = process.env.X_BEARER_TOKEN?.trim() ?? "";
  if (!token) {
    console.log(
      "X_BEARER_TOKEN is not set; skipping X Articles sync. Add the repo secret and re-run the workflow.",
    );
    process.exit(0);
  }

  const outFile = process.env.X_ARTICLES_FILE?.trim() || defaultOutFile;
  const existing = await loadExistingXArticles(outFile);
  const incremental = Boolean(existing.newestId);
  const found = [];
  let newestId = existing.newestId;
  let paginationToken;

  for (let page = 0; page < MAX_PAGES; page += 1) {
    const body = await fetchPage(token, {
      max_results: String(MAX_RESULTS),
      "tweet.fields": "article,article_title,created_at,entities",
      expansions: "article.cover_media,attachments.media_keys",
      "media.fields": "url,preview_image_url,width,height,type,alt_text",
      exclude: "replies,retweets",
      ...(incremental && existing.newestId ? { since_id: existing.newestId } : {}),
      ...(paginationToken ? { pagination_token: paginationToken } : {}),
    });

    const pageArticles = articlesFromTimeline(body);
    found.push(...pageArticles);

    const pagePosts = Array.isArray(body?.data) ? body.data : [];
    for (const post of pagePosts) {
      if (typeof post.id === "string" && (!newestId || post.id > newestId)) {
        newestId = post.id;
      }
    }
    if (typeof body?.meta?.newest_id === "string") {
      if (!newestId || body.meta.newest_id > newestId) {
        newestId = body.meta.newest_id;
      }
    }

    paginationToken = body?.meta?.next_token;
    if (!paginationToken) break;
    // Incremental sync only needs new tweets; stop after the first empty page.
    if (incremental && pagePosts.length === 0) break;
  }

  const articles = mergeStoredArticles(existing.articles, found);
  const updatedAt = new Date().toISOString();
  const serialized = serializeXArticlesFile(
    existing,
    { articles, newestId },
    updatedAt,
  );

  if (!serialized) {
    console.log(
      `X Articles unchanged (${articles.length} stored). Nothing to commit.`,
    );
    process.exit(0);
  }

  await writeXArticlesFile(outFile, serialized);
  console.log(
    `Wrote ${articles.length} X Article(s) to data/x-articles.json (${found.length} in this fetch).`,
  );
};

const isDirectRun = process.argv[1] === fileURLToPath(import.meta.url);
if (isDirectRun) {
  await sync();
}
