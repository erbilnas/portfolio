import { describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";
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
    expect(welcomeActions).toContain("triggerRef.value?.contains(event.target)");
    expect(welcomeActions).toContain("if (!open.value) return;");
    expect(welcomeActions).toContain("onViewportChange");
    expect(welcomeActions).toContain("menuRef.value?.contains(event.target)");
    expect(welcomeActions).toContain('Teleport to="body"');
    expect(welcomeActions).toContain('@click="closeMenu()"');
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
      ].join(" ");
      expect(copy).not.toMatch(/[—–]/);
    }
  });
});
