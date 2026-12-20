export interface GitHubRepo {
  name: string;
  description: string | null;
  html_url: string;
  homepage: string | null;
  topics?: string[];
  language: string | null;
  fork: boolean;
  stargazers_count?: number;
  forks_count?: number;
  updated_at?: string;
}
