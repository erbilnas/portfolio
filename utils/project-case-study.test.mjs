import assert from "node:assert/strict";
import { test } from "node:test";
import { mapRepoToProject } from "./map-github-repo.ts";
import {
  formatCount,
  formatRepoDate,
  isInteractiveEventTarget,
  repoHighlights,
  repoStats,
  safeLinkUrl,
  stackBadges,
  toAppCaseStudy,
  toRepoCaseStudy,
} from "./project-case-study.ts";

test("mapRepoToProject keeps fetched GitHub fields and drops empty homepage", () => {
  const project = mapRepoToProject({
    name: "Bakla Vue",
    description: " Vue wrappers ",
    html_url: "https://github.com/erbilnas/baklavue",
    homepage: "  ",
    topics: ["vue", "Vue", "ui"],
    language: "TypeScript",
    fork: false,
    stargazers_count: 12,
    forks_count: 3,
    updated_at: "2026-03-04T10:00:00Z",
  });

  assert.equal(project.key, "bakla-vue");
  assert.equal(project.description, "Vue wrappers");
  assert.equal(project.language, "TypeScript");
  assert.deepEqual(project.topics, ["vue", "ui"]);
  assert.deepEqual(project.tech, ["vue", "ui"]);
  assert.equal(project.stars, 12);
  assert.equal(project.forks, 3);
  assert.equal(project.updatedAt, "2026-03-04T10:00:00Z");
  assert.equal(project.visit, undefined);
});

test("mapRepoToProject falls back to language when topics are missing", () => {
  const project = mapRepoToProject({
    name: "portfolio",
    description: null,
    html_url: "https://github.com/erbilnas/portfolio",
    homepage: "https://erbilnas.com",
    language: "Vue",
    fork: false,
  });

  assert.equal(project.description, "");
  assert.deepEqual(project.tech, ["Vue"]);
  assert.equal(project.visit, "https://erbilnas.com");
  assert.equal(project.stars, undefined);
});

test("mapRepoToProject drops non-http homepages", () => {
  const project = mapRepoToProject({
    name: "portfolio",
    description: null,
    html_url: "https://github.com/erbilnas/portfolio",
    homepage: "javascript:alert(1)",
    language: null,
    fork: false,
  });

  assert.equal(project.visit, undefined);
  assert.equal(project.github, "https://github.com/erbilnas/portfolio");
  assert.equal(safeLinkUrl("data:text/html,hi"), undefined);
  assert.equal(safeLinkUrl("//evil.example"), undefined);
  assert.equal(safeLinkUrl("/resume"), "/resume");
});

test("stackBadges dedupes language and topics without inventing labels", () => {
  assert.deepEqual(
    stackBadges({
      language: "TypeScript",
      topics: ["nuxt", "TypeScript"],
      tech: ["vue"],
    }),
    ["TypeScript", "nuxt", "vue"],
  );
  assert.deepEqual(stackBadges({}), []);
});

test("repo highlights and stats only include fields that exist", () => {
  const project = mapRepoToProject({
    name: "portfolio",
    description: "Personal site",
    html_url: "https://github.com/erbilnas/portfolio",
    homepage: "https://erbilnas.com",
    topics: ["nuxt"],
    language: "Vue",
    fork: false,
    stargazers_count: 0,
    forks_count: 1,
    updated_at: "2026-01-15T00:00:00Z",
  });

  assert.deepEqual(repoHighlights(project), [
    { key: "homepage", value: "https://erbilnas.com" },
  ]);

  const stats = repoStats(project, "en");
  assert.equal(stats[0]?.key, "stars");
  assert.equal(stats[0]?.value, "0");
  assert.equal(stats[1]?.key, "forks");
  assert.equal(stats[2]?.key, "updated");
  assert.match(stats[2]?.value ?? "", /2026/);
});

test("format helpers reject invalid dates and keep locale grouping", () => {
  assert.equal(formatRepoDate("not-a-date", "en"), "");
  assert.equal(formatCount(1200, "en"), "1,200");
});

test("card clicks ignore nested links and buttons", () => {
  const link = {
    closest: (selector) => (selector.includes("a") ? link : null),
  };
  const body = {
    closest: () => null,
  };

  assert.equal(isInteractiveEventTarget(null), false);
  assert.equal(isInteractiveEventTarget(body), false);
  assert.equal(isInteractiveEventTarget(link), true);
});

test("app case study uses catalog copy and the existing preview image", () => {
  const view = toAppCaseStudy({
    app: {
      id: "farkle",
      brandColor: "#c2410c",
      url: "https://farkle.erbilnas.com/",
      image: "/sponsored/farkle-logo.webp",
      imageFit: "contain",
      year: "2026",
    },
    name: "Farkle",
    tagline: "Play Farkle online",
    problem: "Local Farkle needs a table",
    stack: "Realtime rooms on the web",
    outcome: "A live game in a browser",
  });

  assert.equal(view.kind, "app");
  assert.equal(view.image, "/sponsored/farkle-logo.webp");
  assert.equal(view.liveUrl, "https://farkle.erbilnas.com/");
  assert.equal(view.githubUrl, undefined);
  assert.deepEqual(
    view.highlights.map((item) => item.key),
    ["problem", "stack", "outcome"],
  );
});

test("app case study keeps a catalog GitHub URL when one is set", () => {
  const view = toAppCaseStudy({
    app: {
      id: "how2",
      brandColor: "#2563EB",
      url: "https://how2.erbilnas.com",
      github: "https://github.com/erbilnas/how2",
      image: "/sponsored/how2-icon.svg",
      imageFit: "contain",
      year: "2026",
    },
    name: "how2",
    tagline: "Interactive setup guides",
  });

  assert.equal(view.liveUrl, "https://how2.erbilnas.com");
  assert.equal(view.githubUrl, "https://github.com/erbilnas/how2");
});

test("repo case study exposes GitHub and live URLs from mapped data", () => {
  const view = toRepoCaseStudy(
    mapRepoToProject({
      name: "portfolio",
      description: "Personal site",
      html_url: "https://github.com/erbilnas/portfolio",
      homepage: "https://erbilnas.com",
      language: "Vue",
      fork: false,
      stargazers_count: 4,
    }),
    "en",
  );

  assert.equal(view.githubUrl, "https://github.com/erbilnas/portfolio");
  assert.equal(view.liveUrl, "https://erbilnas.com");
  assert.deepEqual(view.badges, ["Vue"]);
});
