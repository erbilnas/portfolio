export const BOT_CATEGORY_IDS = [
  "leadership",
  "management",
  "technology",
  "finance",
  "operation",
] as const;

export const BOT_CLUSTER_IDS = [
  "management",
  "technology",
  "finance",
  "operation",
] as const;

export type BotClusterId = (typeof BOT_CLUSTER_IDS)[number];

export const BOT_EDGE_KINDS = ["command", "peer", "memory"] as const;

export type BotEdgeKind = (typeof BOT_EDGE_KINDS)[number];

export type BotCategoryId = (typeof BOT_CATEGORY_IDS)[number];

export const BOT_FILTER_IDS = ["all", ...BOT_CATEGORY_IDS] as const;

export type BotFilterId = (typeof BOT_FILTER_IDS)[number];

export const BOT_IDS = [
  "owner",
  "chief-of-staff",
  "hr",
  "bot-advisor",
  "persistent-bot-memory",
  "usage-optimizer",
  "second-brain",
  "finance-manager",
  "software-engineer",
  "code-reviewer",
  "site-reliability-engineer",
  "tesla-autopilot",
  "home-assistant",
  "community-manager",
  "family-care",
  "game-scout",
  "travel-agency",
  "health-care",
  "tutor",
] as const;

export type BotId = (typeof BOT_IDS)[number];

export const HANDOFF_STEP_IDS = [
  "request",
  "chiefOfStaff",
  "softwareEngineer",
  "pullRequest",
  "codeReviewer",
  "humanApproval",
  "deploy",
  "specialist",
  "independentReview",
  "report",
  "proposedChange",
  "draft",
  "brief",
  "sharedMemory",
  "auditNotes",
  "efficiencyNotes",
  "owner",
] as const;

export type HandoffStepId = (typeof HANDOFF_STEP_IDS)[number];

export const GUARDRAIL_IDS = [
  "leastPrivilege",
  "humanInTheLoop",
  "independentReview",
  "noSecrets",
  "architectureOnly",
  "humanRemainsInControl",
] as const;

export type GuardrailId = (typeof GUARDRAIL_IDS)[number];

export interface BotRecord {
  id: BotId;
  category: BotCategoryId;
  handoff: readonly HandoffStepId[];
  guardrails: readonly GuardrailId[];
}

export interface BotGraphEdge {
  id: string;
  from: BotId;
  to: BotId;
  kind: BotEdgeKind;
}
