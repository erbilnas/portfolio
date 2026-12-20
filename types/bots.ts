export const BOT_CATEGORY_IDS = [
  "leadership",
  "technology",
  "operation",
  "finance",
  "shared",
] as const;

export type BotCategoryId = (typeof BOT_CATEGORY_IDS)[number];

export const BOT_FILTER_IDS = ["all", ...BOT_CATEGORY_IDS] as const;

export type BotFilterId = (typeof BOT_FILTER_IDS)[number];

export const BOT_IDS = [
  "owner",
  "chief-of-staff",
  "software-engineer",
  "code-reviewer",
  "site-reliability-engineer",
  "home-assistant",
  "tesla-autopilot",
  "travel-agency",
  "community-manager",
  "family-care",
  "game-scout",
  "finance-manager",
  "persistent-bot-memory",
  "bot-advisor",
  "usage-optimizer",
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
