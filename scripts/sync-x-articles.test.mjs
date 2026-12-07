import assert from "node:assert/strict";
import { mkdtemp, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { serializeXArticlesFile } from "../server/utils/writing-feed.mjs";
import {
  loadExistingXArticles,
  writeXArticlesFile,
} from "./sync-x-articles.mjs";

const sample = {
  id: "2129871927590162432",
  title: "How I keep improving my personal site",
  preview: "I treat my portfolio as a ecosystem I keep shipping.",
  url: "https://x.com/i/article/2129871927590162432",
  cover: "https://pbs.twimg.com/media/example.jpg",
  date: "2026-11-27T13:07:06.000Z",
};

test("loadExistingXArticles treats a missing file as an empty list", async () => {
  const dir = await mkdtemp(join(tmpdir(), "x-articles-missing-"));
  try {
    const loaded = await loadExistingXArticles(join(dir, "data", "x-articles.json"));
    assert.deepEqual(loaded, { articles: [] });
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
});

test("writeXArticlesFile creates the data directory when it does not exist", async () => {
  const dir = await mkdtemp(join(tmpdir(), "x-articles-mkdir-"));
  const outFile = join(dir, "data", "x-articles.json");
  try {
    const serialized = serializeXArticlesFile(
      { articles: [] },
      { articles: [sample], newestId: sample.id },
      "2026-12-07T00:00:00.000Z",
    );
    await writeXArticlesFile(outFile, serialized);
    const written = JSON.parse(await readFile(outFile, "utf8"));
    assert.equal(written.articles.length, 1);
    assert.equal(written.articles[0].id, sample.id);
    assert.equal(written.newestId, sample.id);
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
});

test("a missing data dir can be seeded, then loaded back", async () => {
  const dir = await mkdtemp(join(tmpdir(), "x-articles-roundtrip-"));
  const outFile = join(dir, "data", "x-articles.json");
  try {
    const existing = await loadExistingXArticles(outFile);
    assert.equal(existing.articles.length, 0);
    const serialized = serializeXArticlesFile(
      existing,
      { articles: [sample], newestId: sample.id },
      "2026-12-07T00:00:00.000Z",
    );
    await writeXArticlesFile(outFile, serialized);
    const loaded = await loadExistingXArticles(outFile);
    assert.equal(loaded.articles[0].title, sample.title);
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
});

