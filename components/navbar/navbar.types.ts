export type NavbarSection =
  | "welcome"
  | "about-me"
  | "skills"
  | "experience"
  | "ai-team"
  | "projects"
  | "current-vibes"
  | "guestbook";

export interface NavigationItem {
  id?: string;
  icon: Component;
  label: string;
  action: () => void;
  badge?: boolean;
}

