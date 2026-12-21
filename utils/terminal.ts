import {
  questHelpLines,
  runQuestCommand,
  type QuestMessages,
  type TerminalQuestState,
} from "./terminal-quest";

export const TERMINAL_COMMANDS = [
  "help",
  "whoami",
  "stack",
  "vibes",
  "contact",
  "ls",
  "cat",
  "clear",
  "exit",
] as const;

export const QUEST_TERMINAL_COMMANDS = [
  "signal",
  "scan",
  "decode",
  "unlock",
] as const;

export type TerminalCommandName = (typeof TERMINAL_COMMANDS)[number];
export type QuestTerminalCommandName = (typeof QUEST_TERMINAL_COMMANDS)[number];

export interface ParsedTerminalInput {
  command: string;
  args: string[];
}

export interface TerminalSkillGroup {
  category: string;
  skills: string[];
}

export interface TerminalContactLink {
  label: string;
  href: string;
}

export interface TerminalVibesSnapshot {
  coding?: string;
  music?: string;
  gaming?: string;
  reading?: string;
  watching?: string;
}

export interface TerminalMessages {
  helpHeader: string;
  helpLines: Record<TerminalCommandName, string>;
  unknown: string;
  emptyVibes: string;
  vibesLoading: string;
  labels: {
    coding: string;
    music: string;
    gaming: string;
    reading: string;
    watching: string;
    email: string;
  };
  quest: QuestMessages;
}

export interface TerminalContext {
  name: string;
  role: string;
  bio: string;
  stack: TerminalSkillGroup[];
  vibes: TerminalVibesSnapshot;
  vibesPending: boolean;
  email: string;
  links: TerminalContactLink[];
  messages: TerminalMessages;
  quest: TerminalQuestState;
}

export interface TerminalRunResult {
  lines: string[];
  clear?: boolean;
  exit?: boolean;
  quest?: TerminalQuestState;
  unlockedNow?: boolean;
}

export function parseTerminalInput(raw: string): ParsedTerminalInput {
  const parts = raw.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return { command: "", args: [] };
  const [command, ...args] = parts;
  return { command: command.toLowerCase(), args };
}

export function isTerminalCommand(
  value: string,
): value is TerminalCommandName {
  return (TERMINAL_COMMANDS as readonly string[]).includes(value);
}

export function isQuestTerminalCommand(
  value: string,
): value is QuestTerminalCommandName {
  return (QUEST_TERMINAL_COMMANDS as readonly string[]).includes(value);
}

function formatUnknown(template: string, command: string) {
  return template.replace("{command}", command);
}

function helpLines(
  messages: TerminalMessages,
  quest: TerminalQuestState,
): string[] {
  return [
    messages.helpHeader,
    ...TERMINAL_COMMANDS.map(
      (command) => `  ${command.padEnd(8)} ${messages.helpLines[command]}`,
    ),
    "",
    ...questHelpLines(quest, messages.quest),
  ];
}

function whoamiLines(ctx: TerminalContext): string[] {
  return [ctx.name, ctx.role, ctx.bio].filter((line) => line.trim().length > 0);
}

function stackLines(ctx: TerminalContext): string[] {
  if (ctx.stack.length === 0) return [ctx.messages.emptyVibes];
  return ctx.stack.flatMap((group) => [
    group.category,
    `  ${group.skills.join(", ")}`,
  ]);
}

function vibesLines(ctx: TerminalContext): string[] {
  if (ctx.vibesPending) return [ctx.messages.vibesLoading];

  const rows: Array<[string, string | undefined]> = [
    [ctx.messages.labels.coding, ctx.vibes.coding],
    [ctx.messages.labels.music, ctx.vibes.music],
    [ctx.messages.labels.gaming, ctx.vibes.gaming],
    [ctx.messages.labels.reading, ctx.vibes.reading],
    [ctx.messages.labels.watching, ctx.vibes.watching],
  ];

  const lines = rows
    .filter(([, value]) => Boolean(value))
    .map(([label, value]) => `${label}: ${value}`);

  return lines.length > 0 ? lines : [ctx.messages.emptyVibes];
}

function contactLines(ctx: TerminalContext): string[] {
  const lines = [`${ctx.messages.labels.email}: ${ctx.email}`];
  for (const link of ctx.links) {
    if (!link.href) continue;
    lines.push(`${link.label}: ${link.href}`);
  }
  return lines;
}

export function runTerminalCommand(
  raw: string,
  ctx: TerminalContext,
): TerminalRunResult {
  const { command, args } = parseTerminalInput(raw);
  if (!command) return { lines: [] };

  const questResult = runQuestCommand(
    command,
    args,
    ctx.quest,
    ctx.messages.quest,
  );
  if (questResult) {
    return {
      lines: questResult.lines,
      quest: questResult.state,
      unlockedNow: questResult.unlockedNow,
    };
  }

  if (!isTerminalCommand(command)) {
    return { lines: [formatUnknown(ctx.messages.unknown, command)] };
  }

  switch (command) {
    case "help":
      return { lines: helpLines(ctx.messages, ctx.quest) };
    case "whoami":
      return { lines: whoamiLines(ctx) };
    case "stack":
      return { lines: stackLines(ctx) };
    case "vibes":
      return { lines: vibesLines(ctx) };
    case "contact":
      return { lines: contactLines(ctx) };
    case "ls":
    case "cat":
      return { lines: [] };
    case "clear":
      return { lines: [], clear: true };
    case "exit":
      return { lines: [], exit: true };
    default: {
      const exhaustive: never = command;
      return { lines: [formatUnknown(ctx.messages.unknown, exhaustive)] };
    }
  }
}

export function pushHistory(history: string[], entry: string, limit = 50) {
  const trimmed = entry.trim();
  if (!trimmed) return history;
  const next =
    history[history.length - 1] === trimmed ? history : [...history, trimmed];
  return next.length > limit ? next.slice(next.length - limit) : next;
}

export function historyStep(
  history: string[],
  cursor: number,
  direction: "up" | "down",
): { cursor: number; value: string } {
  if (history.length === 0) return { cursor: -1, value: "" };

  if (direction === "up") {
    const next = cursor < 0 ? history.length - 1 : Math.max(0, cursor - 1);
    return { cursor: next, value: history[next] ?? "" };
  }

  if (cursor < 0) return { cursor: -1, value: "" };
  const next = cursor + 1;
  if (next >= history.length) return { cursor: -1, value: "" };
  return { cursor: next, value: history[next] ?? "" };
}
