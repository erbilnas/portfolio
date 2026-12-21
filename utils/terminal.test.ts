import { describe, expect, test } from "bun:test";
import {
  historyStep,
  parseTerminalInput,
  pushHistory,
  runTerminalCommand,
  type TerminalContext,
} from "./terminal";
import { isPaletteHotkey, isTerminalHotkey, isTypingTarget } from "./keyboard";

const messages: TerminalContext["messages"] = {
  helpHeader: "Available commands",
  helpLines: {
    help: "List commands",
    whoami: "Show bio",
    stack: "Show skills",
    vibes: "Show live vibes",
    contact: "Show contact links",
    ls: "List files",
    cat: "Read a file",
    clear: "Clear output",
    exit: "Close terminal",
  },
  unknown: "Unknown command: {command}",
  emptyVibes: "No live vibes yet.",
  vibesLoading: "Loading vibes...",
  labels: {
    coding: "Coding",
    music: "Music",
    gaming: "Gaming",
    reading: "Reading",
    watching: "Watching",
    email: "Email",
  },
  quest: {
    helpHint: "A faint carrier sits under the noise. Try ls.",
    helpUnlocked: "Retro CRT is unlocked. Toggle it in Settings.",
    ls: ["readme.txt", "signal.log"],
    catUsage: "Usage: cat filename",
    catMissing: "No such file: {file}",
    readme: ["Field notes", "Type signal."],
    signalLogIdle: ["[no lock]"],
    signalLogLocked: ["LOCK 7.13"],
    signalOk: ["Carrier acquired. Run scan."],
    signalAgain: ["Carrier still held. Run scan."],
    scanNeed: ["No carrier. Run signal first."],
    scanOk: ["Packet captured. Run decode."],
    scanAgain: ["Packet already captured. Run decode."],
    decodeNeed: ["Nothing to decode. Run scan first."],
    decodeOk: ["Decoded payload: PHOSPHOR. Run unlock."],
    decodeAgain: ["Payload already decoded: PHOSPHOR."],
    unlockNeed: ["Channel sealed. Decode the payload first."],
    unlockBadPass: ["Passphrase rejected."],
    unlockOk: ["Phosphor channel open. Retro CRT theme unlocked."],
    unlockAgain: ["Already unlocked."],
  },
};

const ctx: TerminalContext = {
  name: "Erbil Nas",
  role: "Software Engineer",
  bio: "I'm a software engineer.",
  stack: [{ category: "Favorites", skills: ["Vue", "Nuxt"] }],
  vibes: {
    coding: "42 contributions",
    music: "Last played · Song · Artist",
  },
  vibesPending: false,
  email: "erbil@erbilnas.com",
  links: [
    { label: "GitHub", href: "https://github.com/erbilnas" },
    { label: "Empty", href: "" },
  ],
  messages,
  quest: { stage: "idle" },
};

describe("parseTerminalInput", () => {
  test("trims and lowercases the command", () => {
    expect(parseTerminalInput("  WHOAMI  ")).toEqual({
      command: "whoami",
      args: [],
    });
  });

  test("returns an empty command for blank input", () => {
    expect(parseTerminalInput("   ")).toEqual({ command: "", args: [] });
  });
});

describe("runTerminalCommand", () => {
  test("lists available commands", () => {
    const result = runTerminalCommand("help", ctx);
    expect(result.lines[0]).toBe("Available commands");
    expect(result.lines.some((line) => line.includes("whoami"))).toBe(true);
    expect(result.lines.some((line) => line.includes("ls"))).toBe(true);
    expect(result.lines.some((line) => line.includes("exit"))).toBe(true);
    expect(result.lines.some((line) => line.includes("Try ls"))).toBe(true);
  });

  test("lists quest files and reads the field notes", () => {
    expect(runTerminalCommand("ls", ctx).lines).toEqual([
      "readme.txt",
      "signal.log",
    ]);
    expect(runTerminalCommand("cat readme.txt", ctx).lines).toEqual([
      "Field notes",
      "Type signal.",
    ]);
  });

  test("advances the hidden quest through unlock", () => {
    const signaled = runTerminalCommand("signal", ctx);
    expect(signaled.quest?.stage).toBe("signaled");

    const scanned = runTerminalCommand("scan", {
      ...ctx,
      quest: signaled.quest!,
    });
    expect(scanned.quest?.stage).toBe("scanned");

    const decoded = runTerminalCommand("decode", {
      ...ctx,
      quest: scanned.quest!,
    });
    expect(decoded.quest?.stage).toBe("decoded");

    const unlocked = runTerminalCommand("unlock", {
      ...ctx,
      quest: decoded.quest!,
    });
    expect(unlocked.unlockedNow).toBe(true);
    expect(unlocked.quest?.stage).toBe("unlocked");
  });

  test("prints bio data for whoami", () => {
    expect(runTerminalCommand("whoami", ctx).lines).toEqual([
      "Erbil Nas",
      "Software Engineer",
      "I'm a software engineer.",
    ]);
  });

  test("prints skills for stack", () => {
    expect(runTerminalCommand("stack", ctx).lines).toEqual([
      "Favorites",
      "  Vue, Nuxt",
    ]);
  });

  test("prints live vibes and skips missing rows", () => {
    expect(runTerminalCommand("vibes", ctx).lines).toEqual([
      "Coding: 42 contributions",
      "Music: Last played · Song · Artist",
    ]);
  });

  test("shows a loading line while vibes are pending", () => {
    expect(
      runTerminalCommand("vibes", { ...ctx, vibesPending: true }).lines,
    ).toEqual(["Loading vibes..."]);
  });

  test("prints contact links and skips empty hrefs", () => {
    expect(runTerminalCommand("contact", ctx).lines).toEqual([
      "Email: erbil@erbilnas.com",
      "GitHub: https://github.com/erbilnas",
    ]);
  });

  test("flags clear and exit", () => {
    expect(runTerminalCommand("clear", ctx)).toEqual({
      lines: [],
      clear: true,
    });
    expect(runTerminalCommand("exit", ctx)).toEqual({
      lines: [],
      exit: true,
    });
  });

  test("reports unknown commands", () => {
    expect(runTerminalCommand("sudo", ctx).lines).toEqual([
      "Unknown command: sudo",
    ]);
  });
});

describe("history helpers", () => {
  test("appends unique consecutive entries", () => {
    expect(pushHistory(["help"], "help")).toEqual(["help"]);
    expect(pushHistory(["help"], "whoami")).toEqual(["help", "whoami"]);
  });

  test("walks history with up and down", () => {
    const history = ["help", "stack"];
    expect(historyStep(history, -1, "up")).toEqual({
      cursor: 1,
      value: "stack",
    });
    expect(historyStep(history, 1, "up")).toEqual({
      cursor: 0,
      value: "help",
    });
    expect(historyStep(history, 0, "down")).toEqual({
      cursor: 1,
      value: "stack",
    });
    expect(historyStep(history, 1, "down")).toEqual({
      cursor: -1,
      value: "",
    });
  });
});

describe("keyboard helpers", () => {
  test("detects palette and terminal hotkeys", () => {
    expect(
      isPaletteHotkey({
        key: "k",
        metaKey: true,
        ctrlKey: false,
        altKey: false,
      }),
    ).toBe(true);
    expect(
      isPaletteHotkey({
        key: "k",
        metaKey: false,
        ctrlKey: true,
        altKey: false,
      }),
    ).toBe(true);
    expect(
      isTerminalHotkey({
        key: "`",
        metaKey: false,
        ctrlKey: false,
        altKey: false,
      }),
    ).toBe(true);
  });

  test("treats form fields as typing targets", () => {
    expect(isTypingTarget({ tagName: "INPUT" } as unknown as EventTarget)).toBe(
      true,
    );
    expect(isTypingTarget({ tagName: "DIV" } as unknown as EventTarget)).toBe(
      false,
    );
  });
});
