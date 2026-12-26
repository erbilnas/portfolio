import type { Project } from "~/types/projects";
import type { SponsoredApp } from "~/types/sponsored-app";

export type CaseStudyKind = "repo" | "app";

export type CaseStudyHighlightKey =
  | "overview"
  | "language"
  | "topics"
  | "homepage"
  | "problem"
  | "stack"
  | "outcome"
  | "year";

export interface CaseStudyHighlight {
  key: CaseStudyHighlightKey;
  value: string;
}

export interface CaseStudyStat {
  key: "stars" | "forks" | "updated" | "year";
  value: string;
}

export interface CaseStudyView {
  kind: CaseStudyKind;
  id: string;
  name: string;
  description: string;
  image?: string;
  imageFit?: "cover" | "contain";
  badges: string[];
  stats: CaseStudyStat[];
  highlights: CaseStudyHighlight[];
  githubUrl?: string;
  liveUrl?: string;
}

const uniqueLabels = (values: Array<string | null | undefined>) => {
  const seen = new Set<string>();
  const labels: string[] = [];
  for (const value of values) {
    const label = value?.trim();
    if (!label) continue;
    const key = label.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    labels.push(label);
  }
  return labels;
};

export const stackBadges = (input: {
  language?: string | null;
  topics?: string[];
  tech?: string[];
}) => uniqueLabels([input.language, ...(input.topics ?? []), ...(input.tech ?? [])]);

export const formatCount = (value: number, locale: string) =>
  new Intl.NumberFormat(locale).format(value);

export const formatRepoDate = (iso: string, locale: string) => {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "";
  return new Intl.DateTimeFormat(locale, {
    year: "numeric",
    month: "short",
    day: "numeric",
  }).format(date);
};

export const isExternalUrl = (url: string) => /^https?:\/\//i.test(url);

const INTERACTIVE_EVENT_SELECTOR =
  "a, button, input, textarea, select, label, summary, [role='button'], [role='link']";

/** True when a click started on a nested control, so a card handler should ignore it. */
export const isInteractiveEventTarget = (target: EventTarget | null) => {
  if (!target || typeof (target as Element).closest !== "function") {
    return false;
  }
  return Boolean((target as Element).closest(INTERACTIVE_EVENT_SELECTOR));
};

/** Keep http(s) and same-site paths. Drop javascript:, data:, and protocol-relative URLs. */
export const safeLinkUrl = (value?: string | null) => {
  const url = value?.trim();
  if (!url) return undefined;
  if (url.startsWith("/") && !url.startsWith("//") && !url.startsWith("/\\")) {
    return url;
  }
  try {
    const parsed = new URL(url);
    if (parsed.protocol === "http:" || parsed.protocol === "https:") return url;
  } catch {
    return undefined;
  }
  return undefined;
};

export const repoHighlights = (project: Project): CaseStudyHighlight[] => {
  const highlights: CaseStudyHighlight[] = [];
  const homepage = safeLinkUrl(project.visit);
  if (homepage) {
    highlights.push({ key: "homepage", value: homepage });
  }
  return highlights;
};

export const repoStats = (
  project: Project,
  locale: string,
): CaseStudyStat[] => {
  const stats: CaseStudyStat[] = [];
  if (typeof project.stars === "number") {
    stats.push({ key: "stars", value: formatCount(project.stars, locale) });
  }
  if (typeof project.forks === "number") {
    stats.push({ key: "forks", value: formatCount(project.forks, locale) });
  }
  if (project.updatedAt) {
    const formatted = formatRepoDate(project.updatedAt, locale);
    if (formatted) stats.push({ key: "updated", value: formatted });
  }
  return stats;
};

export const toRepoCaseStudy = (
  project: Project,
  locale: string,
): CaseStudyView => ({
  kind: "repo",
  id: project.key,
  name: project.name,
  description: project.description.trim(),
  badges: stackBadges(project),
  stats: repoStats(project, locale),
  highlights: repoHighlights(project),
  githubUrl: safeLinkUrl(project.github),
  liveUrl: safeLinkUrl(project.visit),
});

export const toAppCaseStudy = (input: {
  app: SponsoredApp;
  name: string;
  tagline: string;
  problem?: string;
  stack?: string;
  outcome?: string;
}): CaseStudyView => {
  const highlights: CaseStudyHighlight[] = [];
  if (input.problem?.trim()) {
    highlights.push({ key: "problem", value: input.problem.trim() });
  }
  if (input.stack?.trim()) {
    highlights.push({ key: "stack", value: input.stack.trim() });
  }
  if (input.outcome?.trim()) {
    highlights.push({ key: "outcome", value: input.outcome.trim() });
  }

  return {
    kind: "app",
    id: input.app.id,
    name: input.name,
    description: input.tagline.trim(),
    image: input.app.image || undefined,
    imageFit: input.app.imageFit,
    badges: [],
    stats: input.app.year.trim()
      ? [{ key: "year", value: input.app.year.trim() }]
      : [],
    highlights,
    githubUrl: safeLinkUrl(input.app.github),
    liveUrl: safeLinkUrl(input.app.url),
  };
};
