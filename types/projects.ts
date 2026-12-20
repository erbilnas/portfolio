export interface Project {
  key: string;
  name: string;
  description: string;
  github?: string;
  visit?: string;
  /** Glaze Store listing URL — shown with brand icon like GitHub */
  glaze?: string;
  language?: string;
  topics?: string[];
  tech?: string[];
  stars?: number;
  forks?: number;
  updatedAt?: string;
}
