import { describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import en from "../locales/en.json";
import ja from "../locales/ja.json";
import tr from "../locales/tr.json";

const welcomeActions = readFileSync(
  new URL("../pages/welcome/WelcomeActions.vue", import.meta.url),
  "utf8",
);

describe("welcome ecosystem capsule", () => {
  test("keeps how2, Skills, and Scripts in one external-link group", () => {
    expect(welcomeActions).toContain('href: "https://how2.erbilnas.com"');
    expect(welcomeActions).toContain('href: "https://skills.erbilnas.com/"');
    expect(welcomeActions).toContain('href: "https://scripts.erbilnas.com/"');
    expect(welcomeActions).toContain('target="_blank"');
    expect(welcomeActions).toContain('rel="noopener noreferrer"');
    expect(welcomeActions).toContain("LiquidGlass");
    expect(welcomeActions).toContain(":radius=\"999\"");
    expect(welcomeActions).toContain("hidden text-neutral-500 sm:inline");
    expect(welcomeActions).toContain("BookOpen");
    expect(welcomeActions).toContain("Sparkles");
    expect(welcomeActions).toContain("Terminal");
  });

  test("localizes the how2 hint without dash punctuation", () => {
    expect(en.welcome.sitesHow2Hint).toBe("Guides");
    expect(tr.welcome.sitesHow2Hint).toBe("Rehberler");
    expect(ja.welcome.sitesHow2Hint).toBe("ガイド");

    for (const locale of [en, tr, ja]) {
      const copy = [
        locale.welcome.sitesLabel,
        locale.welcome.sitesHow2,
        locale.welcome.sitesHow2Hint,
        locale.welcome.sitesHow2Aria,
        locale.welcome.sitesSkills,
        locale.welcome.sitesSkillsMark,
        locale.welcome.sitesScripts,
      ].join(" ");
      expect(copy).not.toMatch(/[—–]/);
    }
  });
});
