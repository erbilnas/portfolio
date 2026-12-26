import { describe, expect, test } from "bun:test";
import {
  TERMINAL_COMMAND_KEYWORDS,
  filterCommands,
  moveActiveIndex,
  type PaletteCommand,
} from "./command-palette";

const commands: PaletteCommand[] = [
  {
    id: "section-projects",
    group: "sections",
    label: "Projects",
    keywords: ["work", "apps"],
  },
  {
    id: "project-baklavue",
    group: "projects",
    label: "Baklavue",
    keywords: ["vue", "design system"],
    hint: "2025",
  },
  {
    id: "action-theme",
    group: "actions",
    label: "Toggle theme",
    keywords: ["dark", "light"],
  },
  {
    id: "action-terminal",
    group: "actions",
    label: "Open terminal",
    keywords: [...TERMINAL_COMMAND_KEYWORDS],
  },
  {
    id: "how2-teslamate",
    group: "guides",
    label: "TeslaMate",
    keywords: ["teslamate", "guide"],
  },
  {
    id: "script-export-playlist",
    group: "scripts",
    label: "Export a playlist before it disappears",
    keywords: ["playlist", "youtube music"],
  },
];

describe("filterCommands", () => {
  test("returns every command when the query is empty", () => {
    expect(filterCommands(commands, "")).toEqual(commands);
    expect(filterCommands(commands, "   ")).toEqual(commands);
  });

  test("matches labels case-insensitively", () => {
    expect(filterCommands(commands, "bakla").map((item) => item.id)).toEqual([
      "project-baklavue",
    ]);
  });

  test("matches keywords and hints", () => {
    expect(filterCommands(commands, "design").map((item) => item.id)).toEqual([
      "project-baklavue",
    ]);
    expect(filterCommands(commands, "2025").map((item) => item.id)).toEqual([
      "project-baklavue",
    ]);
  });

  test("requires every token to match", () => {
    expect(filterCommands(commands, "toggle dark").map((item) => item.id)).toEqual(
      ["action-theme"],
    );
    expect(filterCommands(commands, "toggle baklavue")).toEqual([]);
  });

  test("returns an empty list when nothing matches", () => {
    expect(filterCommands(commands, "zzzz")).toEqual([]);
  });

  test("finds how2 guides and scripts from short queries", () => {
    expect(filterCommands(commands, "teslamate").map((item) => item.id)).toEqual(
      ["how2-teslamate"],
    );
    expect(filterCommands(commands, "playlist").map((item) => item.id)).toEqual([
      "script-export-playlist",
    ]);
  });

  test("finds the terminal from secret and keyboard aliases", () => {
    for (const query of [
      "terminal",
      "cli",
      "shell",
      "console",
      "secret",
      "easter egg",
      "quest",
      "`",
      "~",
      "uçbirim",
      "gizli",
      "ipucu",
    ]) {
      expect(filterCommands(commands, query).map((item) => item.id)).toContain(
        "action-terminal",
      );
    }
  });
});

describe("moveActiveIndex", () => {
  test("wraps around the list", () => {
    expect(moveActiveIndex(0, -1, 3)).toBe(2);
    expect(moveActiveIndex(2, 1, 3)).toBe(0);
  });

  test("returns 0 for an empty list", () => {
    expect(moveActiveIndex(4, 1, 0)).toBe(0);
  });
});
