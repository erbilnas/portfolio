import type { GitHubRepo } from "~/types/github";
import type { Project } from "~/types/projects";
import { safeLinkUrl } from "~/utils/project-case-study";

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

export const mapRepoToProject = (repo: GitHubRepo): Project => {
  const topics = uniqueLabels(repo.topics ?? []);
  const language = repo.language?.trim() || undefined;
  const tech = topics.length > 0 ? topics : language ? [language] : [];

  return {
    key: repo.name.toLowerCase().replace(/\s+/g, "-"),
    name: repo.name,
    description: repo.description?.trim() || "",
    tech,
    language,
    topics,
    stars:
      typeof repo.stargazers_count === "number"
        ? repo.stargazers_count
        : undefined,
    forks: typeof repo.forks_count === "number" ? repo.forks_count : undefined,
    updatedAt: repo.updated_at || undefined,
    github: safeLinkUrl(repo.html_url),
    visit: safeLinkUrl(repo.homepage),
  };
};
