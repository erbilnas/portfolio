import { describe, expect, test } from "bun:test";
import {
  DEFAULT_QUEST_STATE,
  QUEST_PASSPHRASE,
  catQuestFile,
  loadQuestState,
  parseQuestState,
  runQuestCommand,
  saveQuestState,
  type QuestMessages,
} from "./terminal-quest";
import { TERMINAL_QUEST_STORAGE_KEY, type PrefStorage } from "./settings-prefs";

const messages: QuestMessages = {
  helpHint: "A faint carrier sits under the noise. Try ls.",
  helpUnlocked: "Retro CRT is unlocked. Toggle it in Settings.",
  ls: ["readme.txt", "signal.log"],
  catUsage: "Usage: cat filename",
  catMissing: "No such file: {file}",
  readme: ["Field notes", "Type signal."],
  signalLogIdle: ["[no lock]", "Run signal, then scan."],
  signalLogLocked: ["LOCK 7.13", "PAYLOAD 50 48 4F 53 50 48 4F 52"],
  signalOk: ["Carrier acquired. Run scan."],
  signalAgain: ["Carrier still held. Run scan."],
  scanNeed: ["No carrier. Run signal first."],
  scanOk: ["Packet captured. Run decode."],
  scanAgain: ["Packet already captured. Run decode."],
  decodeNeed: ["Nothing to decode. Run scan first."],
  decodeOk: [`Decoded payload: ${QUEST_PASSPHRASE}. Run unlock.`],
  decodeAgain: [`Payload already decoded: ${QUEST_PASSPHRASE}.`],
  unlockNeed: ["Channel sealed. Decode the payload first."],
  unlockBadPass: ["Passphrase rejected."],
  unlockOk: ["Phosphor channel open. Retro CRT theme unlocked."],
  unlockAgain: ["Already unlocked."],
};

function memoryStorage(initial: Record<string, string> = {}): PrefStorage {
  const data = { ...initial };
  return {
    getItem: (key) => (key in data ? data[key] : null),
    setItem: (key, value) => {
      data[key] = value;
    },
  };
}

describe("parseQuestState", () => {
  test("falls back to idle for invalid payloads", () => {
    expect(parseQuestState(null)).toEqual(DEFAULT_QUEST_STATE);
    expect(parseQuestState({ stage: "nope" })).toEqual(DEFAULT_QUEST_STATE);
    expect(parseQuestState({ stage: "scanned" })).toEqual({ stage: "scanned" });
  });
});

describe("quest files", () => {
  test("hides the payload until scan succeeds", () => {
    expect(catQuestFile("signal.log", { stage: "idle" }, messages)).toEqual(
      messages.signalLogIdle,
    );
    expect(catQuestFile("signal.log", { stage: "scanned" }, messages)).toEqual(
      messages.signalLogLocked,
    );
  });
});

describe("runQuestCommand", () => {
  test("walks signal, scan, decode, unlock", () => {
    let state = { ...DEFAULT_QUEST_STATE };

    const signal = runQuestCommand("signal", [], state, messages);
    expect(signal?.state.stage).toBe("signaled");
    state = signal!.state;

    const scan = runQuestCommand("scan", [], state, messages);
    expect(scan?.state.stage).toBe("scanned");
    state = scan!.state;

    const decode = runQuestCommand("decode", [], state, messages);
    expect(decode?.state.stage).toBe("decoded");
    expect(decode?.lines[0]).toContain(QUEST_PASSPHRASE);
    state = decode!.state;

    const unlock = runQuestCommand("unlock", [], state, messages);
    expect(unlock?.unlockedNow).toBe(true);
    expect(unlock?.state.stage).toBe("unlocked");
  });

  test("blocks later steps until the previous one is done", () => {
    expect(
      runQuestCommand("scan", [], DEFAULT_QUEST_STATE, messages)?.lines,
    ).toEqual(messages.scanNeed);
    expect(
      runQuestCommand("decode", [], { stage: "signaled" }, messages)?.lines,
    ).toEqual(messages.decodeNeed);
    expect(
      runQuestCommand("unlock", [], { stage: "scanned" }, messages)?.lines,
    ).toEqual(messages.unlockNeed);
  });

  test("rejects a wrong unlock passphrase", () => {
    const result = runQuestCommand(
      "unlock",
      ["WRONG"],
      { stage: "decoded" },
      messages,
    );
    expect(result?.unlockedNow).toBe(false);
    expect(result?.state.stage).toBe("decoded");
    expect(result?.lines).toEqual(messages.unlockBadPass);
  });

  test("accepts the recovered passphrase", () => {
    const result = runQuestCommand(
      "unlock",
      ["phosphor"],
      { stage: "decoded" },
      messages,
    );
    expect(result?.unlockedNow).toBe(true);
  });
});

describe("quest persistence", () => {
  test("round-trips quest progress", () => {
    const storage = memoryStorage();
    saveQuestState(storage, { stage: "decoded" });
    expect(storage.getItem(TERMINAL_QUEST_STORAGE_KEY)).toContain("decoded");
    expect(loadQuestState(storage)).toEqual({ stage: "decoded" });
  });
});
