import type { BotRecord } from "~/types/bots";

/**
 * Public architecture catalog. Names and copy live in locale files under `bots.*`.
 * Keep this list free of secrets, internal ids, private repos, and personal details.
 */
export const bots: readonly BotRecord[] = [
  {
    id: "owner",
    category: "leadership",
    handoff: [
      "request",
      "chiefOfStaff",
      "specialist",
      "independentReview",
      "owner",
    ],
    guardrails: ["humanInTheLoop", "leastPrivilege", "architectureOnly"],
  },
  {
    id: "chief-of-staff",
    category: "leadership",
    handoff: ["request", "chiefOfStaff", "specialist", "humanApproval"],
    guardrails: ["leastPrivilege", "humanInTheLoop", "noSecrets"],
  },
  {
    id: "hr",
    category: "management",
    handoff: ["request", "chiefOfStaff", "specialist", "draft", "humanApproval"],
    guardrails: ["humanInTheLoop", "leastPrivilege", "architectureOnly"],
  },
  {
    id: "bot-advisor",
    category: "management",
    handoff: ["request", "specialist", "auditNotes", "humanApproval"],
    guardrails: ["humanInTheLoop", "architectureOnly", "leastPrivilege"],
  },
  {
    id: "persistent-bot-memory",
    category: "management",
    handoff: ["request", "sharedMemory", "specialist"],
    guardrails: ["leastPrivilege", "noSecrets", "architectureOnly"],
  },
  {
    id: "usage-optimizer",
    category: "management",
    handoff: ["request", "specialist", "efficiencyNotes", "humanApproval"],
    guardrails: ["humanInTheLoop", "leastPrivilege", "noSecrets"],
  },
  {
    id: "second-brain",
    category: "management",
    handoff: ["request", "chiefOfStaff", "specialist", "brief"],
    guardrails: ["leastPrivilege", "noSecrets", "architectureOnly"],
  },
  {
    id: "finance-manager",
    category: "finance",
    handoff: ["request", "chiefOfStaff", "specialist", "brief", "humanApproval"],
    guardrails: ["humanInTheLoop", "leastPrivilege", "noSecrets"],
  },
  {
    id: "software-engineer",
    category: "technology",
    handoff: [
      "request",
      "chiefOfStaff",
      "softwareEngineer",
      "pullRequest",
      "codeReviewer",
      "humanApproval",
      "deploy",
    ],
    guardrails: ["leastPrivilege", "independentReview", "humanInTheLoop"],
  },
  {
    id: "code-reviewer",
    category: "technology",
    handoff: [
      "pullRequest",
      "codeReviewer",
      "independentReview",
      "humanApproval",
    ],
    guardrails: ["independentReview", "leastPrivilege", "humanInTheLoop"],
  },
  {
    id: "site-reliability-engineer",
    category: "technology",
    handoff: ["request", "specialist", "report", "humanApproval"],
    guardrails: ["leastPrivilege", "humanInTheLoop", "noSecrets"],
  },
  {
    id: "tesla-autopilot",
    category: "technology",
    handoff: ["request", "chiefOfStaff", "specialist", "brief"],
    guardrails: [
      "humanRemainsInControl",
      "leastPrivilege",
      "architectureOnly",
    ],
  },
  {
    id: "home-assistant",
    category: "technology",
    handoff: [
      "request",
      "chiefOfStaff",
      "specialist",
      "proposedChange",
      "humanApproval",
    ],
    guardrails: ["leastPrivilege", "humanInTheLoop", "architectureOnly"],
  },
  {
    id: "community-manager",
    category: "operation",
    handoff: ["request", "chiefOfStaff", "specialist", "draft", "humanApproval"],
    guardrails: ["humanInTheLoop", "leastPrivilege", "noSecrets"],
  },
  {
    id: "family-care",
    category: "operation",
    handoff: ["request", "chiefOfStaff", "specialist", "draft", "humanApproval"],
    guardrails: ["humanInTheLoop", "architectureOnly", "noSecrets"],
  },
  {
    id: "game-scout",
    category: "operation",
    handoff: ["request", "chiefOfStaff", "specialist", "brief"],
    guardrails: ["leastPrivilege", "architectureOnly"],
  },
  {
    id: "travel-agency",
    category: "operation",
    handoff: ["request", "chiefOfStaff", "specialist", "draft", "humanApproval"],
    guardrails: ["humanInTheLoop", "leastPrivilege", "architectureOnly"],
  },
  {
    id: "health-care",
    category: "operation",
    handoff: ["request", "chiefOfStaff", "specialist", "brief", "humanApproval"],
    guardrails: ["humanInTheLoop", "leastPrivilege", "noSecrets"],
  },
  {
    id: "tutor",
    category: "operation",
    handoff: ["request", "chiefOfStaff", "specialist", "brief"],
    guardrails: ["leastPrivilege", "architectureOnly"],
  },
];
