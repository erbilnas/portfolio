import assert from "node:assert/strict";
import { test } from "node:test";
import {
  OG_HEIGHT,
  OG_WIDTH,
  buildOgImage,
  buildOgImageUrl,
  buildOgSvg,
  escapeXml,
  formatOgVibe,
  loadOgVibeSummary,
  ogResponseHeaders,
  parseOgQuery,
  resolveOgCopy,
  resolveOgLocale,
  sanitizeOgText,
} from "./og-image.ts";

test("sanitizeOgText strips tags, collapses space, and caps length", () => {
  assert.equal(sanitizeOgText("  hello   world  ", 40), "hello world");
  assert.equal(sanitizeOgText("<b>Erbil</b>", 40), "Erbil");
  assert.equal(sanitizeOgText("a".repeat(20), 8).endsWith("…"), true);
  assert.equal(sanitizeOgText("a".repeat(20), 8).length, 8);
});

test("parseOgQuery sanitizes locale, section, title, and vibe flags", () => {
  const parsed = parseOgQuery({
    locale: "TR",
    section: "About Me",
    title: "  <script>alert(1)</script> Custom Title  ",
    subtitle: "Line\none",
    vibe: "0",
  });

  assert.equal(parsed.locale, "tr");
  assert.equal(parsed.section, "about-me");
  assert.equal(parsed.title, "alert(1) Custom Title");
  assert.equal(parsed.subtitle, "Line one");
  assert.equal(parsed.includeVibe, false);
});

test("invalid locale and unknown section fall back safely", () => {
  assert.equal(resolveOgLocale("de"), "en");
  assert.equal(resolveOgLocale(""), "en");
  assert.equal(resolveOgLocale(["ja"]), "ja");

  const parsed = parseOgQuery({
    locale: "fr",
    section: "not-a-section",
    title: "",
  });
  assert.equal(parsed.locale, "en");
  assert.equal(parsed.section, null);
  assert.equal(parsed.title, null);
});

test("resolveOgCopy uses locale defaults and optional section labels", () => {
  const english = resolveOgCopy(parseOgQuery({}));
  assert.equal(english.name, "Erbil Nas");
  assert.equal(english.role, "Senior Software Engineer");
  assert.equal(english.domain, "erbilnas.com");

  const japanese = resolveOgCopy(parseOgQuery({ locale: "ja", section: "projects" }));
  assert.equal(japanese.role, "シニアソフトウェアエンジニア");
  assert.equal(japanese.subtitle, "プロジェクト");
});

test("SVG builder escapes untrusted title text", () => {
  const copy = resolveOgCopy(parseOgQuery({ title: `Ada & <Bob> "Quote"` }));
  const svg = buildOgSvg(copy);
  assert.equal(copy.name, `Ada & "Quote"`);
  assert.match(svg, /Ada &amp; &quot;Quote&quot;/);
  assert.equal(svg.includes("<Bob>"), false);
  assert.equal(escapeXml(`<x>&"`), "&lt;x&gt;&amp;&quot;");
});

test("vibe summary times out and falls back without throwing", async () => {
  const summary = await loadOgVibeSummary("en", () => new Promise(() => {}), 20);
  assert.equal(summary, null);

  const formatted = formatOgVibe("en", {
    name: "Nightcall",
    artist: "Kavinsky",
    is_playing: true,
  });
  assert.equal(formatted, "Listening to Nightcall · Kavinsky");
});

test("OG response headers and PNG content stay crawler-safe", async () => {
  const headers = ogResponseHeaders(false);
  assert.equal(headers["Content-Type"], "image/png");
  assert.match(headers["Cache-Control"], /max-age=3600/);
  assert.equal(headers["X-Content-Type-Options"], "nosniff");

  const image = await buildOgImage(
    { locale: "en", vibe: "0", title: "Erbil Nas" },
    { timeoutMs: 20 },
  );

  assert.equal(image.contentType, "image/png");
  assert.equal(image.body.subarray(0, 8).toString("hex"), "89504e470d0a1a0a");
  assert.equal(image.copy.alt.includes("Erbil Nas"), true);

  const sharp = (await import("sharp")).default;
  const meta = await sharp(image.body).metadata();
  assert.equal(meta.width, OG_WIDTH);
  assert.equal(meta.height, OG_HEIGHT);
  assert.equal(meta.format, "png");
});

test("buildOgImageUrl uses request origin and locale fallback", () => {
  assert.equal(
    buildOgImageUrl("https://preview.erbilnas.com/", "tr"),
    "https://preview.erbilnas.com/api/og?locale=tr",
  );
  assert.equal(
    buildOgImageUrl("https://erbilnas.com", "nope"),
    "https://erbilnas.com/api/og?locale=en",
  );
});
