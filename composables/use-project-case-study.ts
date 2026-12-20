import type { Project } from "~/types/projects";
import type { SponsoredApp } from "~/types/sponsored-app";

export type CaseStudySource =
  | { kind: "repo"; project: Project }
  | { kind: "app"; app: SponsoredApp };

export const useProjectCaseStudy = () => {
  const open = useState("project-case-study-open", () => false);
  const source = useState<CaseStudySource | null>(
    "project-case-study-source",
    () => null,
  );

  const openRepoCaseStudy = (project: Project) => {
    source.value = { kind: "repo", project };
    open.value = true;
  };

  const openAppCaseStudy = (app: SponsoredApp) => {
    source.value = { kind: "app", app };
    open.value = true;
  };

  const closeCaseStudy = () => {
    open.value = false;
  };

  return {
    open,
    source,
    openRepoCaseStudy,
    openAppCaseStudy,
    closeCaseStudy,
  };
};
