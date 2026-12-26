import { describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import {
  ECOSYSTEM_CATALOG,
  HOW2_GUIDES,
  SCRIPT_CATALOG,
  catalogSearchKeywords,
} from "../data/ecosystem-catalog";
import { filterCommands, type PaletteCommand } from "./command-palette";
import en from "../locales/en.json";
import ja from "../locales/ja.json";
import tr from "../locales/tr.json";

const palette = readFileSync(
  new URL("../components/command/CommandPalette.vue", import.meta.url),
  "utf8",
);

const commands: PaletteCommand[] = ECOSYSTEM_CATALOG.map((item) => ({
  id: item.id,
  group: item.group,
  label: item.labels.en,
  hint: item.descriptions.en,
  keywords: catalogSearchKeywords(item),
}));

describe("ecosystem catalog", () => {
  test("lists published how2 guides and the seven scripts", () => {
    expect(HOW2_GUIDES.map((item) => item.href)).toEqual([
      "https://how2.erbilnas.com",
      "https://how2.erbilnas.com/jellyfin-nzb",
      "https://how2.erbilnas.com/teslamate",
      "https://how2.erbilnas.com/home-assistant",
    ]);
    expect(SCRIPT_CATALOG).toHaveLength(7);
    expect(SCRIPT_CATALOG.map((item) => item.href)).toEqual([
      "https://scripts.erbilnas.com/youtube-music/like-all/",
      "https://scripts.erbilnas.com/youtube-music/export-playlist/",
      "https://scripts.erbilnas.com/games/store-helper/",
      "https://scripts.erbilnas.com/games/backlog/",
      "https://scripts.erbilnas.com/teslamate/monthly/",
      "https://scripts.erbilnas.com/x/export-posts/",
      "https://scripts.erbilnas.com/github/stale-repos/",
    ]);
  });

  test("finds TeslaMate and playlist items from command search", () => {
    expect(filterCommands(commands, "teslamate").map((item) => item.id)).toEqual(
      ["how2-teslamate", "script-teslamate-monthly"],
    );
    expect(
      filterCommands(commands, "playlist").map((item) => item.id),
    ).toEqual(["script-like-all", "script-export-playlist"]);
  });

  test("wires the catalog into the command palette and opens a new tab", () => {
    expect(palette).toContain("HOW2_GUIDES");
    expect(palette).toContain("SCRIPT_CATALOG");
    expect(palette).toContain('group: "guides"');
    expect(palette).toContain('group: "scripts"');
    expect(palette).toContain(
      'window.open(item.href, "_blank", "noopener,noreferrer")',
    );
    expect(palette).toContain("closeCommandPalette()");
  });

  test("localizes group headers without dash punctuation", () => {
    expect(en.commandPalette.groups.guides).toBe("how2 Guides");
    expect(tr.commandPalette.groups.guides).toBe("how2 rehberleri");
    expect(ja.commandPalette.groups.guides).toBe("how2ガイド");
    expect(en.commandPalette.groups.scripts).toBe("Scripts");
    for (const locale of [en, tr, ja]) {
      const copy = [
        locale.commandPalette.groups.guides,
        locale.commandPalette.groups.scripts,
        locale.commandPalette.description,
        ...ECOSYSTEM_CATALOG.flatMap((item) => [
          item.labels.en,
          item.labels.tr,
          item.labels.ja,
          item.descriptions.en,
          item.descriptions.tr,
          item.descriptions.ja,
        ]),
      ].join(" ");
      expect(copy).not.toMatch(/[—–]/);
    }
  });
});
