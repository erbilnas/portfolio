import { describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import {
  ecosystemStatusDotClass,
  formatEcosystemLatency,
  toEcosystemStatusMap,
} from "./ecosystem-status";
import en from "../locales/en.json";
import ja from "../locales/ja.json";
import tr from "../locales/tr.json";

const welcomeActions = readFileSync(
  new URL("../pages/welcome/WelcomeActions.vue", import.meta.url),
  "utf8",
);

describe("welcome tools menu", () => {
  test("keeps how2, Skills, and Scripts as external menu links", () => {
    expect(welcomeActions).toContain('href: "https://how2.erbilnas.com"');
    expect(welcomeActions).toContain('href: "https://skills.erbilnas.com/"');
    expect(welcomeActions).toContain('href: "https://scripts.erbilnas.com/"');
    expect(welcomeActions).toContain('target="_blank"');
    expect(welcomeActions).toContain('rel="noopener noreferrer"');
    expect(welcomeActions).toContain('role="menu"');
    expect(welcomeActions).toContain('role="menuitem"');
    expect(welcomeActions).toContain("LiquidGlass");
    expect(welcomeActions).not.toContain(':radius="999"');
  });

  test("exposes an expandable tools trigger with escape and outside close", () => {
    expect(welcomeActions).toContain('aria-haspopup="menu"');
    expect(welcomeActions).toContain(':aria-expanded="open"');
    expect(welcomeActions).toContain('aria-controls="welcome-tools-menu"');
    expect(welcomeActions).toContain('event.key !== "Escape"');
    expect(welcomeActions).toContain("closeMenu(true)");
    expect(welcomeActions).toContain("onDocumentPointerDown");
    expect(welcomeActions).toContain("rootRef.value?.contains(event.target)");
    expect(welcomeActions).toContain("menuRef.value?.contains(event.target)");
    expect(welcomeActions).toContain('Teleport to="body"');
    expect(welcomeActions).toContain('@click="closeMenu()"');
  });

  test("renders a live status dot and latency for each public tool", () => {
    expect(welcomeActions).toContain('"/api/ecosystem-status"');
    expect(welcomeActions).toContain("loadEcosystemStatus");
    expect(welcomeActions).toContain("statusRequested.value = false");
    expect(welcomeActions).toContain("cancelIdleCallback");
    expect(welcomeActions).toContain("clearTimeout(idleTimeout)");
    expect(welcomeActions).toContain("formatEcosystemLatency");
    expect(welcomeActions).toContain("ecosystemStatusDotClass");
    expect(ecosystemStatusDotClass("ok")).toBe("bg-emerald-500");
    expect(ecosystemStatusDotClass("degraded")).toBe("bg-amber-500");
    expect(ecosystemStatusDotClass("down")).toBe("bg-red-500");
    expect(ecosystemStatusDotClass(undefined)).toBe("");
    expect(
      formatEcosystemLatency({ id: "how2", state: "ok", latencyMs: 42 }),
    ).toBe("42ms");
    expect(
      formatEcosystemLatency({ id: "how2", state: "down", latencyMs: 42 }),
    ).toBeNull();
    expect(
      toEcosystemStatusMap({
        services: [{ id: "how2", state: "ok", latencyMs: 42.4 }],
      }).how2,
    ).toEqual({ id: "how2", state: "ok", latencyMs: 42 });
    expect(welcomeActions).toContain("sitesStatusOk");
    expect(welcomeActions).toContain('id: "how2"');
    expect(welcomeActions).toContain('id: "skills"');
    expect(welcomeActions).toContain('id: "scripts"');
    expect(welcomeActions).not.toContain("127.0.0.1");
    expect(welcomeActions).not.toContain("coolify");
  });

  test("localizes the tools menu without dash punctuation", () => {
    expect(en.welcome.tools).toBe("Tools");
    expect(tr.welcome.tools).toBe("Araçlar");
    expect(ja.welcome.tools).toBe("ツール");
    expect(en.welcome.sitesHow2Desc).toBe("Step-by-step setup guides");
    expect(tr.welcome.sitesHow2Desc).toBe("Adım adım kurulum rehberleri");
    expect(ja.welcome.sitesHow2Desc).toBe("ステップ別セットアップガイド");
    expect(en.welcome.sitesSkillsDesc).toBe("AI agent skills");
    expect(tr.welcome.sitesSkillsDesc).toBe("AI ajan becerileri");
    expect(ja.welcome.sitesSkillsDesc).toBe("AIエージェントスキル");
    expect(en.welcome.sitesScriptsDesc).toBe("Utility & automation scripts");
    expect(tr.welcome.sitesScriptsDesc).toBe("Otomasyon ve yardımcı scriptler");
    expect(ja.welcome.sitesScriptsDesc).toBe("自動化・便利スクリプト");

    for (const locale of [en, tr, ja]) {
      const copy = [
        locale.welcome.actionsLabel,
        locale.welcome.tools,
        locale.welcome.toolsAria,
        locale.welcome.sitesLabel,
        locale.welcome.sitesHow2,
        locale.welcome.sitesHow2Desc,
        locale.welcome.sitesHow2Aria,
        locale.welcome.sitesSkills,
        locale.welcome.sitesSkillsDesc,
        locale.welcome.sitesSkillsAria,
        locale.welcome.sitesScripts,
        locale.welcome.sitesScriptsDesc,
        locale.welcome.sitesScriptsAria,
        locale.welcome.sitesStatusOk,
        locale.welcome.sitesStatusDegraded,
        locale.welcome.sitesStatusDown,
      ].join(" ");
      expect(copy).not.toMatch(/[—–]/);
    }
  });
});
