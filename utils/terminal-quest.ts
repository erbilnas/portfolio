import {
  TERMINAL_QUEST_STORAGE_KEY,
  readJsonPref,
  writeJsonPref,
  type PrefStorage,
} from "./settings-prefs";

export const QUEST_PAYLOAD_HEX = "50 48 4F 53 50 48 4F 52";
export const QUEST_PASSPHRASE = "PHOSPHOR";

export const QUEST_STAGES = [
  "idle",
  "signaled",
  "scanned",
  "decoded",
  "unlocked",
] as const;

export type QuestStage = (typeof QUEST_STAGES)[number];

export interface TerminalQuestState {
  stage: QuestStage;
}

export const DEFAULT_QUEST_STATE: TerminalQuestState = { stage: "idle" };

export interface QuestMessages {
  helpHint: string;
  helpUnlocked: string;
  ls: string[];
  catUsage: string;
  catMissing: string;
  readme: string[];
  signalLogIdle: string[];
  signalLogLocked: string[];
  signalOk: string[];
  signalAgain: string[];
  scanNeed: string[];
  scanOk: string[];
  scanAgain: string[];
  decodeNeed: string[];
  decodeOk: string[];
  decodeAgain: string[];
  unlockNeed: string[];
  unlockBadPass: string[];
  unlockOk: string[];
  unlockAgain: string[];
}

export interface QuestCommandResult {
  lines: string[];
  state: TerminalQuestState;
  unlockedNow: boolean;
}

const STAGE_RANK: Record<QuestStage, number> = {
  idle: 0,
  signaled: 1,
  scanned: 2,
  decoded: 3,
  unlocked: 4,
};

export function isQuestStage(value: unknown): value is QuestStage {
  return (
    typeof value === "string" &&
    (QUEST_STAGES as readonly string[]).includes(value)
  );
}

export function parseQuestState(value: unknown): TerminalQuestState {
  if (!value || typeof value !== "object") return { ...DEFAULT_QUEST_STATE };
  const stage = (value as { stage?: unknown }).stage;
  return { stage: isQuestStage(stage) ? stage : "idle" };
}

export function questAtLeast(state: TerminalQuestState, stage: QuestStage) {
  return STAGE_RANK[state.stage] >= STAGE_RANK[stage];
}

export function loadQuestState(
  storage: PrefStorage | null | undefined,
): TerminalQuestState {
  return readJsonPref(
    storage,
    TERMINAL_QUEST_STORAGE_KEY,
    parseQuestState,
    { ...DEFAULT_QUEST_STATE },
  );
}

export function saveQuestState(
  storage: PrefStorage | null | undefined,
  state: TerminalQuestState,
): void {
  writeJsonPref(storage, TERMINAL_QUEST_STORAGE_KEY, state);
}

function normalizeFile(name: string) {
  return name.trim().toLowerCase().replace(/^\.\//, "");
}

function isReadme(name: string) {
  const file = normalizeFile(name);
  return file === "readme" || file === "readme.txt";
}

function isSignalLog(name: string) {
  const file = normalizeFile(name);
  return file === "signal" || file === "signal.log";
}

function withStage(
  state: TerminalQuestState,
  stage: QuestStage,
): TerminalQuestState {
  return questAtLeast(state, stage) ? state : { stage };
}

export function listQuestFiles(messages: QuestMessages): string[] {
  return messages.ls;
}

export function catQuestFile(
  file: string | undefined,
  state: TerminalQuestState,
  messages: QuestMessages,
): string[] {
  if (!file) return [messages.catUsage];
  if (isReadme(file)) return messages.readme;
  if (isSignalLog(file)) {
    return questAtLeast(state, "scanned")
      ? messages.signalLogLocked
      : messages.signalLogIdle;
  }
  return [messages.catMissing.replace("{file}", file)];
}

export function runQuestCommand(
  command: string,
  args: string[],
  state: TerminalQuestState,
  messages: QuestMessages,
): QuestCommandResult | null {
  switch (command) {
    case "ls":
      return { lines: listQuestFiles(messages), state, unlockedNow: false };
    case "cat":
      return {
        lines: catQuestFile(args[0], state, messages),
        state,
        unlockedNow: false,
      };
    case "signal": {
      if (questAtLeast(state, "signaled")) {
        return { lines: messages.signalAgain, state, unlockedNow: false };
      }
      return {
        lines: messages.signalOk,
        state: withStage(state, "signaled"),
        unlockedNow: false,
      };
    }
    case "scan": {
      if (!questAtLeast(state, "signaled")) {
        return { lines: messages.scanNeed, state, unlockedNow: false };
      }
      if (questAtLeast(state, "scanned")) {
        return { lines: messages.scanAgain, state, unlockedNow: false };
      }
      return {
        lines: messages.scanOk,
        state: withStage(state, "scanned"),
        unlockedNow: false,
      };
    }
    case "decode": {
      if (!questAtLeast(state, "scanned")) {
        return { lines: messages.decodeNeed, state, unlockedNow: false };
      }
      if (questAtLeast(state, "decoded")) {
        return { lines: messages.decodeAgain, state, unlockedNow: false };
      }
      return {
        lines: messages.decodeOk,
        state: withStage(state, "decoded"),
        unlockedNow: false,
      };
    }
    case "unlock": {
      if (state.stage === "unlocked") {
        return { lines: messages.unlockAgain, state, unlockedNow: false };
      }
      if (!questAtLeast(state, "decoded")) {
        return { lines: messages.unlockNeed, state, unlockedNow: false };
      }
      const pass = args[0]?.toUpperCase();
      if (pass && pass !== QUEST_PASSPHRASE) {
        return { lines: messages.unlockBadPass, state, unlockedNow: false };
      }
      return {
        lines: messages.unlockOk,
        state: { stage: "unlocked" },
        unlockedNow: true,
      };
    }
    default:
      return null;
  }
}

export function questHelpLines(
  state: TerminalQuestState,
  messages: QuestMessages,
): string[] {
  return [state.stage === "unlocked" ? messages.helpUnlocked : messages.helpHint];
}
